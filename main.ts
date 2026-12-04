// Amba Ledger — BTC Ledger trading bot (make.fun: BTC Ledger: Trade 14 Assets, Keep the Most BTC)
//
// Reads one JSON candle line per asset on stdin (ETH, SOL, RAY quoted in BTC)
// and answers each line with exactly one JSON decision on stdout:
//   {"action":"hold"} | {"action":"buy","pct":N} | {"action":"sell","pct":N}
//
// Idea, in one paragraph: over three days of 15-minute candles there are only
// a handful of real regime moves, and 15-minute noise is mean-reverting, so the
// bot behaves like a gated, diversified buy-and-hold with a slow escape hatch.
// It builds a one-third position in each asset early, but only while the 6-hour
// momentum is not already falling. Once in, it holds through ordinary pullbacks
// and only sells when a position has lost 4% from entry or total holdings have
// drawn down 3% from their peak. There is no re-entry: in a 72-hour window a
// second regime rarely pays for itself, and re-entries only bought dead-cat
// bounces in backtests. No new buys in the final 12 steps (orders placed there
// never fill). No randomness, no clock, no network: the same candles always
// produce the same decisions.
//
// Portfolio tracking mirrors the ledger rules: total holdings E is the BTC
// balance plus every position at its latest close; a buy spends floor(E*N/100)
// and fills at the next candle's open less the 0.3% fee; a sell fills the same
// way. Fills are applied when the asset's next line arrives, using that line's
// open as the fill price. All arithmetic is plain double-precision floats, so
// the two grading runs agree exactly.

import * as readline from "node:readline";

const ASSETS = ["ETH", "SOL", "RAY"] as const;
type Asset = (typeof ASSETS)[number];

const SCALE = 1e12; // pBTC per BTC, and 1e-12 units per quantity unit
const START_BTC = 1e12;

// Tuned on the practice window (2026-12-01..04) and stress-checked on a
// mirrored (downtrend) and a time-reversed copy of it. See STRATEGY.md.
const BASE_PCT = 33; // build size, percent of total holdings, per asset
const GATE_MOM24 = -0.005; // build gate: 6h log-momentum must not be clearly down
const STOP_LOSS = 0.04; // 4% below entry (log-price) closes the position
const DD_HARD = 0.03; // 3% portfolio drawdown from peak exits everything
const BUILD_UNTIL = 96; // build phase ends after step 96 (24h)
const LAST_BUY_STEP = 276; // orders on the last steps never fill
const MIN_HISTORY = 26; // closes needed before any decision

interface Pending {
  kind: "buy" | "sell";
  amount: number; // buy: pBTC to spend; sell: quantity (1e-12 units) to sell
}

interface AssetState {
  logCloses: number[];
  qty: number; // position, in 1e-12 units
  pending: Pending | null;
  entryLog: number | null; // log close at which the current position was opened
  everIn: boolean;
  lastClose: number | null;
}

const state: Record<Asset, AssetState> = {
  ETH: fresh(),
  SOL: fresh(),
  RAY: fresh(),
};

function fresh(): AssetState {
  return {
    logCloses: [],
    qty: 0,
    pending: null,
    entryLog: null,
    everIn: false,
    lastClose: null,
  };
}

let cash = START_BTC; // pBTC
let peakEquity = START_BTC;

function totalHoldings(): number {
  let e = cash;
  for (const a of ASSETS) {
    const s = state[a];
    if (s.lastClose !== null) e += (s.qty * s.lastClose) / SCALE;
  }
  return e;
}

function reservedBuySpend(): number {
  let r = 0;
  for (const a of ASSETS) {
    const p = state[a].pending;
    if (p !== null && p.kind === "buy") r += p.amount;
  }
  return r;
}

function sellAll(s: AssetState, equity: number): string {
  // Sell 100% of total holdings; the ledger sells the whole position when
  // the requested amount covers it.
  if (s.qty <= 0 || s.lastClose === null) return '{"action":"hold"}';
  const want = Math.floor(equity);
  let amount = Math.floor((want * SCALE) / s.lastClose);
  if (amount <= 0) return '{"action":"hold"}';
  if (amount >= s.qty) amount = s.qty;
  s.pending = { kind: "sell", amount };
  return '{"action":"sell","pct":100}';
}

function decide(asset: Asset, step: number, equity: number): string {
  const s = state[asset];
  const lp = s.logCloses;
  if (lp.length < MIN_HISTORY || s.lastClose === null) {
    return '{"action":"hold"}';
  }

  if (equity > peakEquity) peakEquity = equity;
  const drawdown = 1 - equity / peakEquity;
  const last = lp[lp.length - 1];
  const mom24 = last - lp[lp.length - 25];

  // --- exits (whole position) -------------------------------------------
  if (s.qty > 0) {
    if (s.entryLog !== null && last < s.entryLog - STOP_LOSS) {
      s.entryLog = null;
      return sellAll(s, equity);
    }
    if (drawdown > DD_HARD) {
      s.entryLog = null;
      return sellAll(s, equity);
    }
  }

  // --- entry (once per asset, during the build phase) ----------------------
  if (s.qty === 0 && !s.everIn && step <= BUILD_UNTIL && step <= LAST_BUY_STEP) {
    if (mom24 > GATE_MOM24) {
      const maxPct = Math.floor((cash / equity) * 100);
      if (maxPct >= 20) {
        const usePct = Math.min(BASE_PCT, maxPct);
        const spend = Math.floor((equity * usePct) / 100);
        if (spend > 0 && spend <= cash - reservedBuySpend()) {
          s.pending = { kind: "buy", amount: spend };
          s.entryLog = last;
          s.everIn = true;
          return `{"action":"buy","pct":${usePct}}`;
        }
      }
    }
  }

  return '{"action":"hold"}';
}

function applyFill(asset: Asset, open: number): void {
  const s = state[asset];
  const p = s.pending;
  if (p === null) return;
  s.pending = null;
  if (p.kind === "buy") {
    const qty = (Math.floor((p.amount * 9970) / 10000) * SCALE) / open;
    if (qty > 0) {
      cash -= p.amount;
      s.qty += qty;
    }
    // A buy whose quantity floors to 0 is rejected and takes no BTC.
  } else {
    const gross = Math.floor((p.amount * open) / SCALE);
    const proceeds = Math.floor((gross * 9970) / 10000);
    cash += proceeds;
    s.qty -= p.amount;
  }
}

const rl = readline.createInterface({ input: process.stdin, terminal: false });

rl.on("line", (line: string) => {
  let asset: Asset | null = null;
  let open = NaN;
  let close = NaN;
  try {
    const msg = JSON.parse(line) as {
      asset?: string;
      open?: string;
      close?: string;
    };
    if (msg.asset === "ETH" || msg.asset === "SOL" || msg.asset === "RAY") {
      asset = msg.asset;
    }
    open = Number(msg.open);
    close = Number(msg.close);
  } catch {
    // Not JSON: still answer, so the run is not failed for a missing line.
  }

  if (asset === null || !Number.isFinite(open) || !Number.isFinite(close) || close <= 0 || open <= 0) {
    process.stdout.write('{"action":"hold"}\n');
    return;
  }

  const s = state[asset];
  applyFill(asset, open);
  s.lastClose = close;
  s.logCloses.push(Math.log(close));
  const step = s.logCloses.length - 1;
  const equity = totalHoldings();
  process.stdout.write(decide(asset, step, equity) + "\n");
});
