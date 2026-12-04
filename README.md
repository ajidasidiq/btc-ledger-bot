# Amba Ledger

[![make.fun · u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/ajidasidiq/btc-ledger-bot/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/ajidasidiq/btc-ledger-bot/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

Entry for the make.fun bounty **BTC Ledger: Trade 14 Assets, Keep the Most BTC** — a trading bot that starts with 1 BTC of paper money and trades ETH, SOL and RAY against BTC on 15-minute candles, scored on final BTC × (1 − worst drawdown).

## Strategy

Gated, diversified buy-and-hold with a slow escape hatch: build a one-third position in each asset early (only while its 6-hour momentum is not already falling), hold through ordinary pullbacks, and sell everything only if a position drops 4% below entry or total holdings draw down 3% from peak. No re-entry, no randomness, no network. Full detail in [STRATEGY.md](STRATEGY.md).

## Backtest (practice window, 2026-12-01..04)

| | score | final BTC | worst drawdown | trades |
| --- | --- | --- | --- | --- |
| Amba Ledger | **1.061** | 1.088 | 2.0% | 3 |
| Diversified buy-and-hold | 1.054 | 1.081 | 2.5% | 3 |
| Momentum baseline | 0.621 | 0.788 | 21.2% | 440 |

Stress checks on mirrored (downtrend) and time-reversed copies of the practice window: 0.938 and 0.954, vs 0.821 for buy-and-hold in both.

## Run

```sh
node main.ts
```

Reads one JSON candle line per asset on stdin, writes exactly one JSON decision per line on stdout. Node 22+, no dependencies.

## License

MIT — see [LICENSE](LICENSE).
