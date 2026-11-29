# TOKEN RADAR — the pre-token watchlist, ranked by what the launch would be worth

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/jianyunyi/token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/jianyunyi/token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

An original model (`radar-2`) plus a fully offline dashboard that rank protocols which have real traction but no token yet, by the market value their launch would plausibly carry — and say, for every name, exactly what to do about it.

## The model

- **Comparison sets, not vibes.** Each tokenless protocol is valued at its own category's median market-cap/TVL multiple, computed from tokenized peers in the same snapshot with every peer ratio winsorized to 0.05×–60× first, so one absurd peer cannot bend a whole category. Categories with too few measurable peers fall back to the global median and are graded down for it.
- **Momentum in proportion.** The 7-day TVL change adjusts the estimate through a bounded factor (0.75×–1.35×, square-root damped): growth helps, nothing moons on one green week.
- **Maturity and reach.** Listed age adjusts within 0.90×–1.10× (unknown age is neutral and disclosed); multi-chain deployment adds at most +10%.
- **Derivatives are not issuers.** Protocols whose value would accrue to a parent token (the snapshot's `LIVE_ROWS`: Hyperliquid perps, GMX perps, dYdX V4 and 21 others) are set aside as already-live and never ranked as pre-token.
- **Confidence grades.** A / B / C from TVL scale, whether the category benchmark is real or a fallback, and data completeness — a C is the model saying "thin evidence", in the open.
- **A farm plan per protocol**, generated from its category, chains and grade: the concrete on-chain actions, a weekly cadence, and the risks — including "the honest move is to watch, not farm" where that is the truth.
- **Every watchlist protocol is covered**: all 40 appear on the board; three products the model will not pretend to value are shown explicitly as coverage-only instead of being silently dropped.

Output on the kit snapshot: 266 rows (263 ranked + 3 coverage-only), deterministic across runs.

## The dashboard

`main.ts` emits `board.json`, `data.js` and a static dashboard (no build step, no network): a sortable, searchable, filterable board of every row; a per-protocol intelligence page that shows the valuation step by step ("Why this rank?"); and a Method page that documents the formula, the caps and the failure modes. Estimates are labelled as estimates everywhere.

## Run it

```
node main.ts --input <snapshot.json>
```

writes `board.json`, `data.js`, `dashboard/` and `dossier.json` to the output directory (default `./out`, or `MAKEFUN_OUTPUT_DIR`). Serve the output directory statically and open `dashboard/`.

## Layout

- `lib/model.ts` — the radar-2 model (parsing, benchmarks, scoring, farm plans)
- `dashboard/` — the static board / farm-plan / method views
- `vendor/makefun-board.ts` — the make.fun board library, copied from the bounty kit unchanged
- `main.ts` — the hand-in program described above

MIT licensed. Model estimates, not financial advice.
