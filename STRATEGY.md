# STRATEGY.md — Amba Ledger

## What the bot does

Amba Ledger trades ETH, SOL and RAY against BTC on 15-minute candles, starting
from 1 BTC. It is a gated, diversified buy-and-hold with a slow escape hatch —
deliberately simple, because over 72 hours there are only a handful of real
regime moves and 15-minute noise is mean-reverting: fast trend-following
systems tested on the practice window churned themselves to death on fees
(the momentum baseline scores 0.621 with 440 trades and 0.232 BTC of fees).

1. **Build (steps 26–96, the first 24 hours).** Once per asset, buy 33% of
   total holdings — but only if the asset's 6-hour log-momentum (log close now
   minus log close 24 candles ago) is above −0.5%, i.e. the trend is not
   already falling. If the market opens in a decline, the bot stays in BTC.
   A buy needs at least 26 closes of history and enough free BTC balance.
2. **Hold.** Once in, the bot holds through ordinary pullbacks. No
   profit-taking, no trailing stop, no re-entry: in a 3-day window a second
   regime rarely pays for itself, and re-entries only bought dead-cat bounces
   in backtests.
3. **Escape hatch (whole position, per asset).** Sell everything if the
   position has fallen 4% (log-price) below its entry, or if total holdings
   have drawn down more than 3% from their peak. Either exit is final for
   that asset.
4. **End of window.** No new buys after step 276 — an order decided on the
   last steps never fills, so buying there only risks a fee for nothing.

## What it never does

- No shorts (the ledger has none), no leverage, no trade smaller than 20%
  of total holdings, no randomness, no clock, no network. The same candles
  always produce the same decisions, so the two grading runs agree exactly.
- No volume signal: the feed always reports volume "0".

## How it was tuned

Backtested on the kit's practice window (2026-12-01..04, 288 steps) with an
exact-integer replica of the ledger rules, and stress-checked on a mirrored
(downtrend) and a time-reversed copy of the same window, to avoid overfitting
to one uptrend:

| scenario | score (×1 BTC) | final BTC | worst drawdown | trades |
| --- | --- | --- | --- | --- |
| practice window | 1.061 | 1.088 | 2.0% | 3 |
| mirrored (downtrend) | 0.938 | 0.969 | 3.0% | 6 |
| time-reversed | 0.954 | 0.981 | 3.0% | 4 |
| momentum baseline (practice) | 0.621 | 0.788 | 21.2% | 440 |
| diversified buy-and-hold (practice) | 1.054 | 1.081 | 2.5% | 3 |

The bot matches buy-and-hold in the uptrend and keeps ~11 points more than
buy-and-hold in the mirrored downtrend (0.938 vs 0.821). Slower
momentum/EMA exits were tested and rejected: they fired during a mid-window
pullback in the practice data and missed the late rally, scoring worse on
every scenario.

## Files

- `main.ts` — the bot. Node 22, no dependencies, reads JSON lines on stdin,
  writes one JSON decision per line on stdout.
- `STRATEGY.md` — this file.
- `LICENSE` — MIT.
