# TOKEN RADAR: radar-2 method

radar-2 compares the scale of eligible tokenless protocols using one snapshot.
Its output is an implied launch-value proxy, not an observed token valuation.
The checked-in `lib/model.ts` is the authority for executable defaults.

## Formula in plain language

Start with snapshot TVL, multiply by the selected market-cap/TVL benchmark,
then multiply by momentum, listed-age maturity, and recorded chain breadth.
Round the result to a positive integer dollar value within safe numeric bounds.
The benchmark is a market-cap comparison; calling it implied FDV is a proxy
because future supply, dilution, allocation, and token rights are unknown.

## Comparison sets and winsorization

Use tokenized peers from the same snapshot with finite nonnegative market cap
and positive finite TVL. Token metadata alone cannot provide a usable ratio.
Divide each measurable peer's market cap by its TVL, then clamp that ratio
to 0.05x–60x before taking any medians. Winsorization retains an observation
at a boundary rather than dropping it from the comparison set.
Normalize category labels for comparison. A nonempty category needs at least
three measurable peers to use its own median; otherwise use the global median.
If no peers are measurable anywhere, use the configured fallback multiple.
Record the benchmark source and peer counts so fallback use remains visible.
Snapshot entries are not necessarily independent issuers or disjoint TVL.

## Momentum, maturity, and reach

With current defaults, clamp seven-day TVL change to -50% through +50% and
apply half of that percentage around a neutral 1x momentum factor.
The resulting executable range is 0.75x–1.25x; missing growth is neutral.
Compute listed age in whole days relative to the snapshot's `as_of` date.
The maturity factor rises from 0.65x to 1.05x over the first 365 listed days.
Missing or invalid listing dates use a 90-day imputation for this factor.
Listed age is an indexing proxy, not the protocol's founding date.
Each extra distinct recorded chain adds 2%, capped at a 10% breadth premium.
Missing chain information earns no bonus; deployments do not establish usage.

The hand-in brief describes 0.75x–1.35x momentum and 0.90x–1.10x maturity.
Those ranges differ from the checked-in defaults above; this documentation
does not change the completed model to make it match the brief.

## Eligibility and watchlist coverage

Tokenless status requires no recorded market cap, token symbol, or Gecko ID.
Exclude already-tokenized products and identified receipts, wrappers, or
products linked to a tokenized parent before creating independent launch ranks.
Already-live derivatives such as Hyperliquid perps, GMX perps, and dYdX V4
are not independent pre-token candidates; a derivatives category alone is
not sufficient to exclude an otherwise eligible protocol.
The live panel is separate; its current `LIVE_ROWS` cap is 24, versus the
brief's 21-row reference. Neither number defines pre-token eligibility.
Retain excluded watchlist entries as `rankable: false`, coverage-only rows.
Their $1 schema sentinel is not a valuation and is excluded from the summary's
ranked median, top five, and category totals. All 40 watchlist entries must
remain covered; a missing watchlist record fails validation.

## Confidence and farm plans

Completeness checks category, recorded chains, seven-day growth, and listed age.
Grade A requires all four inputs, at least $50M TVL, and 365 listed days.
Grade B requires at least three inputs, $10M TVL, and 90 listed days.
Other cases receive C; coverage-only entries also receive C.
Grades describe evidence and do not multiply the implied value.
Benchmark reality is disclosed through source and counts; the current grade
function does not automatically downgrade a global-fallback benchmark.
Each eligible protocol gets one category-specific plan with five actions,
its name and recorded network context, TVL-scaled pilot capital, and an
age-based review horizon. Steps include cost and time expectations.
Coverage-only plans explain observation and existing-exposure review instead.
Verify routes, assets, access, custody, fees, and any points program in the
official app; the snapshot does not establish an airdrop entitlement.

## Determinism and honest limits

The same snapshot and constants produce the same board without a live feed.
Values sort descending, with slug ties; category totals use eligible rows,
with deterministic category and leading-protocol ties in the console summary.
Dates come from the snapshot, not the computer's current day.
Estimates are not predictions of a launch, token price, or farming return.
TVL overlap, shared token caps, sparse peers, stale records, and missing data
can distort comparisons. A bounded adjustment limits influence, not error.
Every result is snapshot-dated and should be reconsidered when evidence changes.
