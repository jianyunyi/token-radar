# TOKEN RADAR

[![make.fun competition](https://make.fun/badge/token-radar-01.svg)](https://make.fun/c/token-radar-01)
[![make.fun rank](https://make.fun/badge/token-radar-01/jianyunyi/token-radar/rank.svg)](https://make.fun/c/token-radar-01)
[![make.fun reward](https://make.fun/badge/token-radar-01/jianyunyi/token-radar/reward.svg)](https://make.fun/c/token-radar-01)

TOKEN RADAR ranks pre-token protocols by implied launch value and pairs each
protocol with a practical farm plan. Its radar-2 model turns one protocol
snapshot into a board you can inspect, compare, and question.

This is a make.fun entry for **token-radar-01**. Values are snapshot-based
estimates, not price targets, launch predictions, or promises of eligibility.

## The model

radar-2 starts with a protocol's TVL and a comparison set of tokenized peers.
It explains the estimate through a few bounded adjustments:

- **Comparison sets:** use the median market-cap/TVL multiple of measurable
  tokenized peers in the same category and the same snapshot.
- **Winsorized peers:** clamp each peer ratio to 0.05x–60x before taking the
  median, limiting the influence of extreme observations.
- **Global fallback:** when a category has too few measurable peers, use the
  global median and disclose the weaker category evidence.
- **Bounded momentum:** seven-day TVL momentum changes the estimate through
  a factor constrained to 0.75x–1.25x in the checked-in implementation.
- **Maturity and reach:** listed age contributes a 0.65x–1.05x adjustment;
  multi-chain reach adds at most 10%.
- **Derivatives set aside:** already-live derivative products, including
  Hyperliquid perps, GMX perps, and dYdX V4, never enter the pre-token ranking.
- **Confidence grades:** A, B, and C reflect TVL scale, listed age, and data
  completeness; benchmark source and peer counts supply separate evidence.
- **Farm plans:** each protocol gets one plan so that candidate selection
  leads to a concrete set of activities and explicit uncertainties.

All **40 watchlist protocols** are covered. Coverage-only rows remain visible
without being presented as ranked pre-token opportunities.

The hand-in brief's reference snapshot has 758 protocols and 266 scored rows:
263 ranked candidates plus 3 coverage-only rows. Confidence counts are
**A: 64 / B: 115 / C: 87**, with a median implied value of **$4.71M**.

Its five highest implied values are Base Bridge ($1.49B), Bybit ($958M),
Bitfinex ($842M), Coinbase Bridge ($704M), and Robinhood ($565M).
These are protocol-level comparisons, not estimates of a farmer's allocation.

See [docs/method.md](docs/method.md) for assumptions, limits, and differences
between the brief's parameter ranges and the checked-in implementation.

## The dashboard

The static dashboard presents three views over the generated data:

- **Board:** compare ranked protocols, implied values, and confidence.
- **Farm plan:** inspect the activity plan for an individual protocol.
- **Method:** review the model's assumptions alongside its results.

The output includes `board.json`, `data.js`, the dashboard assets, and
`dossier.json`. The entry runs the supplied `boardIssue` gate before hand-in.

## Run it

Use a Node.js version that supports running erasable TypeScript directly.
From the repository root, pass the snapshot path:

```sh
node main.ts --input <snapshot.json>
```

To generate this hand-in's local output from the supplied snapshot:

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
```

The console summary includes grades, the median, the top five protocols,
and the leaders of the three largest categories by total implied value.

## Layout

- `lib/model.ts` — radar-2 valuation, confidence, and farm-plan logic.
- `dashboard/` — static board, farm-plan, and method views.
- `vendor/makefun-board.ts` — make.fun board schema and validation gate.
- `main.ts` — snapshot input, model execution, summary, and artifact output.

MIT licensed; see [LICENSE](LICENSE).
