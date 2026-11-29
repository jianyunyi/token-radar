/**
 * MODEL_NOTES — radar-2: snapshot comparables, not a token-price forecast.
 *
 * Eligibility: no symbol, CoinGecko id or recorded market cap means pre-token; even a recorded zero
 * cap is token evidence. Exclude receipt categories (Liquid Staking, Liquid Restaking, Staking Pool,
 * Wrapped), explicit single-asset yield wrappers, and distinctive brand/product stems matching a
 * tokenized snapshot entry. Generic words and arbitrary substrings do not prove a parent. Bridges,
 * DEX aggregators, financial Derivatives and other categories remain eligible; versions alone do not
 * imply an existing token. No hand-maintained protocol allowlist is involved.
 *
 * Benchmarks: each tokenized entry with finite nonnegative market cap and positive TVL contributes
 * mcap/TVL winsorized to [0.05, 60] BEFORE taking the median. A category needs >=3 measurable peers;
 * smaller groups use the global median. Metadata without a cap cannot supply a ratio. With no peers,
 * base_multiple is an explicit fallback. The sample unit is a snapshot entry, not an issuer: repeated
 * token caps and parent/child TVL may overlap. Row peer counts expose how much evidence is available.
 *
 * implied FDV = round(TVL × category median × momentum × maturity × breadth).
 * Market-cap comparables are only an FDV proxy: future supply, dilution, allocations and revenue
 * rights are unknown. This estimates scale, not a measured FDV or the probability of a token launch.
 * Momentum: 7d TVL change clamped to [-50, 50]%, weighted by 0.5, gives [0.75, 1.25]. Missing growth
 * is neutral. An outer ±25% bound applies even with custom constants so one week cannot dominate.
 * Maturity: 0.65 + 0.40 × clamp(listed_age / 365, 0, 1): a 35% haircut at listing and at most a 5%
 * premium after a year. Missing/invalid age uses 90 days. Listed age is a proxy, not the founding date.
 * Breadth: +2% per extra DISTINCT recorded chain, capped at +10%. Missing chains earn no bonus.
 * Deployments are only a modest distribution proxy, not evidence of independent users or revenue.
 * Confidence A: all four inputs (category, chains, growth, age), >=$50m TVL and >=365 days; B: >=3
 * inputs, >=$10m and >=90 days; otherwise C. Grades measure evidence, not returns, and do not change FDV.
 *
 * Coverage and eligibility differ: excluded watchlist products remain rankable:false with
 * valuation_status:'coverage-only'. Their required positive integer value is a $1 schema sentinel,
 * NOT an FDV. This preserves the unchanged coverage/rank/value gate and places them at the bottom.
 * Missing watchlist records remain a gate failure. Include all eligible above-floor entries plus up
 * to EARLY_ROWS below-floor entries selected by TVL. Final ordering is value descending, then slug.
 *
 * Plans: five category-specific actions use the actual name/chains, TVL-scaled pilot capital and an
 * age-based review horizon. Asset support, pools, routes, points and rewards must be verified in the
 * named app; the snapshot does not establish them. No activity promises a qualifying airdrop.
 * Benchmark source/counts, all factors, confidence and actual plans are serialized into both outputs.
 */

export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

export interface CategoryBenchmark {
  multiple: number;
  peer_count: number;
  source: 'category' | 'global' | 'fallback';
}

/** Original sandbox fields remain compatible; optional fields disclose snapshot calibration. */
export interface ModelConstants {
  base_multiple: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  unknown_age_days: number;
  breadth_per_chain?: number;
  breadth_cap?: number;
  global_peer_count?: number;
  category_benchmarks?: Record<string, CategoryBenchmark>;
}

export const MODEL: ModelConstants = {
  base_multiple: 0.25, // Only the no-peer fallback, not a universal TVL multiple.
  growth_weight: 0.5,
  growth_floor: -50,
  growth_cap: 50,
  maturity_floor: 0.65,
  maturity_range: 0.4,
  maturity_days: 365,
  unknown_age_days: 90,
  breadth_per_chain: 0.02,
  breadth_cap: 0.10,
};

export const MODEL_VERSION = 'radar-2';
export const EARLY_ROWS = 160;
export const LIVE_ROWS = 24;

export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    base_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
    breadth_multiplier?: number;
    chain_count?: number;
    benchmark_peer_count?: number;
    global_peer_count?: number;
    benchmark_source?: CategoryBenchmark['source'];
    growth_missing?: boolean;
    age_imputed?: boolean;
    valuation_status?: 'scored' | 'coverage-only';
  };
  farm_steps: string[];
  rankable?: boolean;
  exclusion_reason?: string;
  confidence?: 'A' | 'B' | 'C';
  confidence_reasons?: string[];
  data_completeness?: number;
  effort_note?: string;
}

export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  base_multiple?: number;
  breadth_multiplier?: number;
  model?: BoardRow['model'];
  farm_steps?: string[];
  rankable?: boolean;
  exclusion_reason?: string;
  confidence?: 'A' | 'B' | 'C';
  confidence_reasons?: string[];
  data_completeness?: number;
  effort_note?: string;
}

export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
  ranked_size?: number;
  coverage_only_size?: number;
  model_notes?: string[];
}

export interface BoardSummary {
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
}

export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;
const MULTIPLE_MIN = 0.05;
const MULTIPLE_MAX = 60;
const MIN_CATEGORY_PEERS = 3;
const compareSlug = (a: string, b: string): number => a < b ? -1 : a > b ? 1 : 0;
const finite = (value: unknown, fallback: number): number => typeof value === 'number' && Number.isFinite(value) ? value : fallback;
const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
const categoryKey = (category: string | null): string => (category ?? '').trim().toLowerCase();
const chainsOf = (p: SnapshotProtocol): string[] => [...new Set(p.chains.map((c) => c.trim()).filter(Boolean))];

function dateMs(value: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const ms = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value ? ms : NaN;
}

/** Whole listed days; invalid/absent dates are unknown and future listings have zero age. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = dateMs(asOf);
  const b = dateMs(listedAt);
  return Number.isFinite(a) && Number.isFinite(b) ? Math.max(0, Math.floor((a - b) / DAY_MS)) : null;
}

/** Zero cap is token evidence; whitespace identifiers are absent. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && !(p.gecko_id ?? '').trim() && !(p.symbol ?? '').trim();
}

const GENERIC_WORDS = new Set((
  'a an the and by for of on v v1 v2 v3 v4 amm cl cex dex dexs defi finance financial protocol protocols ' +
  'network chain bridge cross canonical exchange trade trading lend lending loan loans borrow borrowing ' +
  'yield aggregator layer liquidity liquid staking stake staked restaking restaked wrapped wrapper vault ' +
  'vaults pool pools pooling farm farming earn savings saving capital curator curators curation markets ' +
  'market derivatives perps perpetual perpetuals spot core native modular isolated prime manager management ' +
  'global zkevm basis dao usd usdc usdt dai usde usds eth weth steth wsteth btc wbtc sol avax bnb sui tao lbtc lst lsts lsd ' +
  'token tokens stable stablecoin asset assets governance incentives collateral strategies strategy'
).split(/\s+/));

function words(value: string): string[] {
  return value.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean);
}

function distinctiveWords(value: string): string[] {
  return words(value).filter((w) => w.length >= 3 && !GENERIC_WORDS.has(w) && !/^v?\d+$/.test(w));
}

function tokenizedStems(protocols: readonly SnapshotProtocol[]): Map<string, string> {
  const stems = new Map<string, string>();
  for (const p of [...protocols].sort((a, b) => compareSlug(a.slug, b.slug))) {
    if (isPreToken(p)) continue;
    // Secondary names like "Stellar" in "Aquarius Stellar" must not claim unrelated Stellar AMMs.
    for (const value of [p.name, p.slug]) {
      const stem = distinctiveWords(value)[0];
      if (stem && !stems.has(stem)) stems.set(stem, p.name);
    }
  }
  return stems;
}

// Joined names may extend a brand only with explicit product endings, not arbitrary text.
const PRODUCT_SUFFIX = /^(?:btc|eth|sol|usd[ctes]?|hype|avax|lst|lsts|staked|staking|restaking|vaults?|v\d+)$/;
const RECEIPT_CATEGORY = /^(?:liquid staking|liquid restaking|staking pool|stablecoin wrapper|wrapped(?: .*)?)$/;
const ASSET_WORD = /^(?:[a-z]{0,5}(?:btc|eth|sol|usd[ctes]?|dai|hype|avax)|lst|lsts|lsd)$/i;

function exclusionReason(p: SnapshotProtocol, stems: Map<string, string>): string | null {
  if (!isPreToken(p)) return 'Token identifier or market cap already recorded';
  if (!Number.isFinite(p.tvl_usd) || p.tvl_usd <= 0) return 'No positive finite TVL to value';
  const category = categoryKey(p.category);
  if (RECEIPT_CATEGORY.test(category)) return 'Receipt or wrapper product category: ' + p.category;
  // A bare wrapped-asset ticker such as WBTC is a receipt even when indexed under Bridge.
  // Match the full asset syntax: ordinary bridge names containing an asset remain eligible.
  if (/\bwrapped\b/i.test(p.name) || /^w(?:btc|eth|sol|tao|avax)$/i.test(p.name.trim())) {
    return 'Name explicitly describes a wrapped asset product';
  }
  if (category === 'yield aggregator' && (
    /\b(?:single[- ]asset|single[- ]token|wrapper|staked|restaked)\b/i.test(p.name) ||
    words(p.name).some((w) => ASSET_WORD.test(w))
  )) return 'Single-asset yield wrapper rather than an independent launch';
  for (const word of new Set([...distinctiveWords(p.name), ...distinctiveWords(p.slug)])) {
    const parent = stems.get(word);
    if (parent) return 'Shares distinctive stem "' + word + '" with tokenized ' + parent;
    for (const [stem, name] of stems) {
      if (stem.length >= 4 && word.startsWith(stem) && PRODUCT_SUFFIX.test(word.slice(stem.length))) {
        return 'Asset/product extension of tokenized ' + name + ' (stem "' + stem + '")';
      }
    }
  }
  return null;
}

/** Optional snapshot context enables brand detection without mutable global state. */
export function isRankable(p: SnapshotProtocol, protocols: readonly SnapshotProtocol[] = []): boolean {
  return exclusionReason(p, tokenizedStems(protocols)) === null;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Recalibrate from raw peers each build; never reuse stale caller category calibration. */
function calibrate(snapshot: Snapshot, model: ModelConstants): ModelConstants {
  const global: number[] = [];
  const categories = new Map<string, number[]>();
  for (const p of snapshot.protocols) {
    const key = categoryKey(p.category);
    if (!categories.has(key)) categories.set(key, []);
    if (isPreToken(p) || p.mcap_usd === null || !Number.isFinite(p.mcap_usd) || p.mcap_usd < 0 || !Number.isFinite(p.tvl_usd) || p.tvl_usd <= 0) continue;
    const multiple = clamp(p.mcap_usd / p.tvl_usd, MULTIPLE_MIN, MULTIPLE_MAX);
    global.push(multiple);
    categories.get(key)!.push(multiple);
  }
  const fallback = clamp(finite(model.base_multiple, MODEL.base_multiple), MULTIPLE_MIN, MULTIPLE_MAX);
  const globalMedian = global.length ? median(global) : fallback;
  const benchmarks: Record<string, CategoryBenchmark> = Object.create(null);
  for (const [key, peers] of [...categories].sort(([a], [b]) => compareSlug(a, b))) {
    const own = key !== '' && peers.length >= MIN_CATEGORY_PEERS;
    benchmarks[key] = { multiple: own ? median(peers) : globalMedian, peer_count: peers.length,
      source: own ? 'category' : global.length ? 'global' : 'fallback' };
  }
  return { ...model, base_multiple: globalMedian, global_peer_count: global.length, category_benchmarks: benchmarks };
}

/** Existing return fields plus category/breadth evidence. Pass radar.model to reproduce row values. */
export function impliedValue(protocol: SnapshotProtocol, asOf: string, model: ModelConstants): {
  implied: number; growthPct: number; growthMult: number; maturityMult: number; age: number | null;
  baseMultiple: number; breadthMult: number; chainCount: number; benchmarkPeers: number;
  benchmarkSource: CategoryBenchmark['source'];
} {
  const age = ageDays(asOf, protocol.listed_at);
  const floor = clamp(finite(model.growth_floor, -50), -50, 50);
  const cap = clamp(finite(model.growth_cap, 50), floor, 50);
  const growthPct = clamp(finite(protocol.change_7d, 0), floor, cap);
  const growthMult = clamp(1 + growthPct / 100 * finite(model.growth_weight, 0.5), 0.75, 1.25);
  const ageForModel = age ?? Math.max(0, finite(model.unknown_age_days, 90));
  const maturityDays = Math.max(1, finite(model.maturity_days, 365));
  const maturityMult = clamp(finite(model.maturity_floor, 0.65) +
    clamp(ageForModel / maturityDays, 0, 1) * finite(model.maturity_range, 0.4), 0.01, 2);
  const chainCount = chainsOf(protocol).length;
  const breadthMult = 1 + Math.min(clamp(finite(model.breadth_cap, 0.10), 0, 0.10),
    Math.max(0, chainCount - 1) * clamp(finite(model.breadth_per_chain, 0.02), 0, 0.10));
  const benchmark = model.category_benchmarks?.[categoryKey(protocol.category)];
  const baseMultiple = clamp(finite(benchmark?.multiple, finite(model.base_multiple, 0.25)), MULTIPLE_MIN, MULTIPLE_MAX);
  const raw = Math.max(0, finite(protocol.tvl_usd, 0)) * baseMultiple * growthMult * maturityMult * breadthMult;
  return {
    implied: clamp(Math.round(raw), 1, Number.MAX_SAFE_INTEGER),
    growthPct, growthMult, maturityMult, age, baseMultiple, breadthMult, chainCount,
    benchmarkPeers: benchmark?.peer_count ?? 0,
    benchmarkSource: benchmark?.source ?? ((model.global_peer_count ?? 0) > 0 ? 'global' : 'fallback'),
  };
}

function confidence(p: SnapshotProtocol, age: number | null): {
  grade: 'A' | 'B' | 'C'; completeness: number; reasons: string[];
} {
  const complete = [!!categoryKey(p.category), chainsOf(p).length > 0,
    p.change_7d !== null && Number.isFinite(p.change_7d), age !== null].filter(Boolean).length;
  const grade = complete === 4 && p.tvl_usd >= 50_000_000 && age !== null && age >= 365 ? 'A'
    : complete >= 3 && p.tvl_usd >= 10_000_000 && age !== null && age >= 90 ? 'B' : 'C';
  return { grade, completeness: complete / 4, reasons: [
    complete + '/4 inputs present: category, chains, seven-day change, listed age',
    'Snapshot TVL ' + usd(p.tvl_usd) + '; A size threshold $50m, B $10m',
    age === null ? 'Listed age missing/invalid; maturity imputed and grade C' : 'Listed age ' + age + ' days; A threshold 365, B 90',
  ] };
}

function boardFromCalibration(snapshot: Snapshot, model: ModelConstants): BoardRow[] {
  const index = new Map(snapshot.protocols.map((p) => [p.slug, p]));
  const stems = tokenizedStems(snapshot.protocols);
  const reasons = new Map(snapshot.protocols.map((p) => [p.slug, exclusionReason(p, stems)]));
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p) chosen.set(slug, p);
  }
  for (const p of snapshot.protocols) {
    if (reasons.get(p.slug) === null && p.tvl_usd >= snapshot.floor_usd) chosen.set(p.slug, p);
  }
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && reasons.get(p.slug) === null && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || compareSlug(a.slug, b.slug))
    .slice(0, EARLY_ROWS);
  for (const p of early) chosen.set(p.slug, p);
  const scored = [...chosen.values()].map((p) => {
    const value = impliedValue(p, snapshot.as_of, model);
    const reason = reasons.get(p.slug) ?? null;
    return { p, value, reason, implied: reason === null ? value.implied : 1 };
  }).sort((a, b) => b.implied - a.implied || compareSlug(a.p.slug, b.p.slug));
  return scored.map(({ p, value, reason, implied }, i): BoardRow => {
    const evidence = confidence(p, value.age);
    return {
      rank: i + 1, slug: p.slug, name: p.name, category: p.category, chains: [...p.chains],
      tvl_usd: p.tvl_usd, change_7d: p.change_7d, mcap_usd: p.mcap_usd, listed_at: p.listed_at,
      gecko_id: p.gecko_id, symbol: p.symbol, token_status: 'pre-token',
      age_days: value.age, implied_value_usd: implied,
      model: {
        base_multiple: value.baseMultiple, growth_pct: value.growthPct,
        growth_multiplier: value.growthMult, maturity_multiplier: value.maturityMult, age_days: value.age,
        breadth_multiplier: value.breadthMult, chain_count: value.chainCount,
        benchmark_peer_count: value.benchmarkPeers, global_peer_count: model.global_peer_count ?? 0,
        benchmark_source: value.benchmarkSource,
        growth_missing: p.change_7d === null || !Number.isFinite(p.change_7d),
        age_imputed: value.age === null, valuation_status: reason === null ? 'scored' : 'coverage-only',
      },
      rankable: reason === null,
      ...(reason === null ? {} : { exclusion_reason: reason }),
      confidence: reason === null ? evidence.grade : 'C',
      confidence_reasons: reason === null ? evidence.reasons : [...evidence.reasons, 'Coverage only: ' + reason + '; $1 is a sentinel, not FDV'],
      data_completeness: evidence.completeness,
      effort_note: reason === null ? effortNote(p, value.age) : p.name + ': observation only; excluded product, no launch farming allocation.',
      farm_steps: (reason === null ? farmSteps(p, value.age) : coverageSteps(p, reason)).map(stepText),
    };
  });
}

export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  return boardFromCalibration(snapshot, calibrate(snapshot, model));
}

export function stepText(step: FarmStep): string {
  let s = step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
  if (s.length > 600) s = s.slice(0, 596) + '...';
  if (s.length < 20) s += ' Check the protocol documentation.';
  return s;
}

function usd(value: number): string {
  const n = Math.max(0, finite(value, 0));
  if (n >= 1_000_000_000) return '$' + (n / 1_000_000_000).toFixed(2) + 'bn';
  if (n >= 1_000_000) return '$' + (n / 1_000_000).toFixed(1) + 'm';
  return '$' + Math.round(n).toLocaleString('en-US');
}

function capitalFor(p: SnapshotProtocol): number {
  return p.tvl_usd >= 1_000_000_000 ? 150 : p.tvl_usd >= 100_000_000 ? 100 : p.tvl_usd >= 10_000_000 ? 50 : 25;
}

function holdDaysFor(age: number | null): number {
  return age === null || age < 90 ? 60 : age < 365 ? 45 : 30;
}

function effortNote(p: SnapshotProtocol, age: number | null): string {
  return p.name + ' (' + (p.category ?? 'Services') + '; ' + usd(p.tvl_usd) + ' TVL): at most $' +
    capitalFor(p) + ' pilot capital plus quoted fees; 30–45 minutes setup, 10–15 minutes weekly over ' +
    holdDaysFor(age) + ' days, then 15 minutes to exit. This is a review horizon, not a reward qualification period; ' +
    'no points or token allocation is established by the snapshot.';
}

function coverageSteps(p: SnapshotProtocol, reason: string): FarmStep[] {
  const chain = chainsOf(p)[0] ?? 'a chain verified in its documentation';
  return [
    { text: p.name + ' is retained for watchlist coverage: ' + reason + '. Its ' + usd(p.tvl_usd) + ' TVL is not an independent token-launch opportunity.', cost: 'no farming allocation', time: '5 minutes to review' },
    { text: 'For ' + p.name + ' on ' + chain + ', inspect the issuer and underlying token before treating a receipt as a new governance token.', cost: 'read-only check', time: '10 minutes' },
    { text: 'Check ' + p.name + "'s official product/token disclosures monthly; a wrapper conversion or staking receipt alone does not change the exclusion.", cost: 'no transactions needed', time: '5 minutes monthly' },
    { text: 'If already using ' + p.name + ', review ' + (p.category ?? 'product') + ' redemption on ' + chain + '; keep records of existing exposure.', cost: 'quoted exit fees only if exiting', time: '10 minutes plus any exit queue' },
  ];
}

/** Five category-specific actions; verify assets/routes in the app instead of inventing support. */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const name = p.name;
  const category = p.category ?? 'Services';
  const c = categoryKey(p.category);
  const chains = chainsOf(p);
  const chain = chains[0] ?? 'a chain confirmed in its official app';
  const network = chains.length > 1 ? chain + ' (also indexed on ' + chains.slice(1, 3).join(', ') +
    (chains.length > 3 ? ' and ' + (chains.length - 3) + ' more' : '') + ')' : chain;
  const budget = capitalFor(p);
  const hold = holdDaysFor(age);
  const context = name + ', ' + category + ', ' + usd(p.tvl_usd) + ' snapshot TVL: use ' + network + '; cap the pilot at $' + budget + '.';
  let actions: [string, string, string, string, string];
  let fees = 'up to $' + budget + ' capital plus ' + chain + ' fees quoted before signing';

  if (c.includes('aggregator') && c.includes('dex')) {
    actions = [
      context + " Compare the app's supported swap routes, spender addresses and total quote against a direct route.",
      'Through ' + name + ' on ' + chain + ', swap a small part of the budget between supported assets you need; inspect minimum received before signing.',
      'Recheck ' + name + ' weekly for ' + hold + ' days; route a necessary swap only when the net quote is competitive and retain receipts.',
      'On ' + name + ', avoid circular swaps, unlimited approvals and routes whose fees consume the pilot; routed volume proves no reward entitlement.',
      'After the ' + name + ' trial on ' + chain + ', reconcile balances and revoke unused router allowances; record route, slippage and fees.',
    ];
  } else if (c.includes('dex') || c === 'liquidity manager') {
    actions = [
      context + " Inspect a supported pair's depth, fees and LP withdrawal rules before choosing a swap or liquidity position.",
      'On ' + name + ' on ' + chain + ', make one small necessary swap; if choosing LP activity, deposit at most the pilot in a documented pair and save the LP receipt.',
      'Review ' + name + ' weekly for ' + hold + ' days: compare fees earned against price divergence and, for concentrated liquidity, check the range.',
      'For ' + name + ', avoid self-trading and illiquid pools; rebalance ' + chain + ' liquidity only when benefits exceed fees and impermanent-loss exposure.',
      'Remove the ' + name + ' test liquidity or settle swap balances on ' + chain + '; record proceeds, fees and approval cleanup before allocating more.',
    ];
  } else if (c.includes('cdp') || c.includes('stablecoin') || c === 'dual-token stablecoin') {
    actions = [
      context + ' Verify collateral support, minimum vault size, stability fee, liquidation ratio and redemption rules in the CDP/stablecoin app.',
      'If ' + name + "'s minimum fits $" + budget + ', deposit supported collateral on ' + chain + '; mint only a small amount with a conservative collateral buffer, otherwise skip.',
      'Check the ' + name + ' collateral ratio and stable-asset peg twice weekly for ' + hold + ' days; repay earlier if the safety buffer shrinks.',
      'For ' + name + ' on ' + chain + ', avoid looping minted assets into collateral, leveraged peg trades and vaults too small for economical repayment.',
      'Repay/burn the ' + name + ' minted balance plus accrued fees, then withdraw collateral on ' + chain + '; log both transactions and verify debt is zero.',
    ];
  } else if (c.includes('lend') || c.includes('collateral management')) {
    actions = [
      context + ' Select a supported supply market after checking utilization, collateral rules, rate history and withdrawal liquidity.',
      'Supply at most $' + budget + ' of a supported asset to ' + name + ' on ' + chain + '; save the supply receipt and leave the position unlevered.',
      'Review ' + name + ' weekly for ' + hold + ' days: record balance/interest, utilization and withdrawal restrictions; transact again only for a real funding need.',
      'Only if borrowing is needed and supported by ' + name + ', limit debt to 25% of collateral and monitor liquidation risk; avoid circular lending on ' + chain + '.',
      'Repay any ' + name + ' debt and accrued interest first, then test a small withdrawal on ' + chain + ' and redeem the rest when liquidity permits.',
    ];
  } else if (c.includes('bridge')) {
    actions = [
      context + ' Verify origin/destination route, asset support, finality time and exit path; indexed chains alone do not prove a route exists.',
      'Quote a supported route involving ' + chain + ' through ' + name + '; send a small test to your own destination wallet, then verify the received token address before sending more.',
      'During the ' + hold + '-day review of ' + name + ', use destination funds for a real supported activity; transfer again only when needed and compare net fees weekly.',
      'On ' + name + ', avoid artificial round trips and lookalike wrapped assets; retain gas for both ends and wait the documented confirmation period.',
      'If returning funds through ' + name + ', test the documented exit and account for challenge periods; log origin hash, destination receipt and cost.',
    ];
  } else if (c.includes('derivative') || c.includes('perp') || c.includes('options')) {
    actions = [
      context + ' Check margin-asset support, minimum order size, funding, liquidation rules and whether a test mode exists.',
      'If accessible, fund ' + name + ' on ' + chain + ' within $' + budget + '; try test mode, then the smallest supported position with isolated margin and no added leverage.',
      'While a ' + name + ' position is open, check margin/funding daily; close after the intended trade instead of holding for the full ' + hold + '-day review.',
      'For ' + name + ', avoid wash volume, leverage loops and trades whose spread/funding consumes the pilot; never add margin solely for presumed points.',
      'Close ' + name + ' orders, settle profit/loss and withdraw unused ' + chain + ' margin; reconcile fees before another legitimate trade.',
    ];
  } else if (c.includes('farm')) {
    actions = [
      context + ' Identify the accepted LP/receipt, underlying pool, lock period and emissions; do not assume a generic stablecoin deposit exists.',
      'Acquire only the supported receipt needed by ' + name + ' on ' + chain + ' within $' + budget + ', then stake a test amount and verify the farm balance.',
      'Review ' + name + "'s emissions and underlying LP exposure weekly for " + hold + ' days; harvest only when claim value exceeds transaction cost.',
      'For ' + name + ', avoid leveraged farming and adding capital to offset falling reward prices; check unstaking penalties before extending the trial.',
      'Unstake the ' + name + ' receipt after any lock, then remove underlying liquidity on ' + chain + '; record emissions separately from capital gains/losses.',
    ];
  } else if (c === 'rwa' || c === 'cedefi') {
    actions = [
      context + ' Read investor eligibility, issuer/custodian disclosures, underlying exposure, minimum subscription and redemption calendar.',
      'If eligible and ' + name + "'s minimum is within $" + budget + ', subscribe through its documented ' + chain + ' route to a supported asset; otherwise observe without depositing.',
      'For ' + name + ', review NAV/asset reports, custody and redemption availability weekly over ' + hold + ' days; app balances do not guarantee liquidity.',
      'Avoid bypassing ' + name + "'s access rules or buying unverified secondary receipts on " + chain + '; check credit, duration and counterparty exposure.',
      'Submit ' + name + "'s documented redemption request when the trial ends, track settlement and reconcile cash received against subscription costs.",
    ];
    fees = 'at most $' + budget + ' subscription if eligible; otherwise $0, plus disclosed fees';
  } else if (/staking|restaking|collateral markets|restaked btc|anchor btc/.test(c)) {
    actions = [
      context + ' Verify accepted stake/collateral, operators, slashing conditions and the unbonding/redemption period.',
      'If ' + name + ' supports a pilot within $' + budget + ', stake/delegate or deposit documented collateral on ' + chain + '; record shares and operator exposure.',
      'Review ' + name + ' weekly for ' + hold + ' days for operator changes, rewards and slashing notices; retain liquid funds for exit fees.',
      'For ' + name + ', avoid borrowing against the receipt and restaking it recursively; a receipt alone is not evidence of a governance allocation.',
      'Request ' + name + "'s documented withdrawal on " + chain + ', track unbonding and verify underlying assets received before reusing capital.',
    ];
  } else if (c.includes('prediction')) {
    actions = [
      context + ' Check access, resolution source, settlement date and minimum trade; choose an event with independently verifiable rules.',
      'Fund ' + name + ' through a supported ' + chain + ' route and buy a small outcome position; risk only a fraction of the $' + budget + ' pilot on a binary loss.',
      'Review ' + name + "'s rules and position weekly for " + hold + ' days or until resolution; record price, size and exit liquidity instead of fabricating turnover.',
      'On ' + name + ', avoid self-matched orders, ambiguous resolution and spending the full pilot just to maintain activity.',
      'At resolution, redeem ' + name + "'s winning position or record the loss; withdraw uncommitted " + chain + ' funds and reconcile fees.',
    ];
  } else if (c.includes('insurance')) {
    actions = [
      context + ' Read the policy: covered events, exclusions, waiting period, claims process and supported purchase assets.',
      'Only for an exposure you hold, request a ' + name + ' cover quote on ' + chain + '; buy suitable cover only if its premium fits $' + budget + '.',
      'For ' + name + ', keep the policy receipt and review cover weekly across ' + hold + ' days; record expiry and claims deadlines instead of artificial deposits.',
      'Avoid assuming ' + name + ' covers every contract loss or that buying cover earns tokens; check exclusions before extending the policy.',
      'When ' + name + ' cover expires, archive it or use the documented claim process for a real covered event; retain evidence and reconcile premium paid.',
    ];
    fees = 'at most $' + budget + ' nonrefundable premium plus quoted purchase fees';
  } else if (/yield|curator|allocator|basis|indexes/.test(c)) {
    const product = c.includes('curator') ? 'a vault whose host explicitly names this curator'
      : c.includes('basis') ? 'a hedged strategy with disclosed funding and venue exposure'
      : c === 'indexes' ? 'an index with published constituents/rebalance rules' : 'a supported vault with disclosed positions';
    actions = [
      context + ' Locate ' + product + '; inspect withdrawal queues, fees, leverage and the yield source.',
      'Through ' + name + "'s documented host/app on " + chain + ', deposit at most $' + budget + ' of an accepted asset into that strategy and save its share/receipt address.',
      'Review ' + name + "'s share value, allocation and liquidity weekly for " + hold + ' days; keep the test within the original strategy risk limits.',
      'For ' + name + ', avoid emissions-only yield, undisclosed leverage and deposit/withdrawal loops; a curated vault may use an external host on ' + chain + '.',
      'Test ' + name + "'s share redemption, allow for withdrawal queues and reconcile assets received against fees; log host, strategy and transaction history.",
    ];
  } else {
    // Services/Payments/Chain/CEX require real use, not a fictitious yield-deposit interface.
    const operation = c === 'payments' ? 'a small supported payment to a recipient you control'
      : c === 'chain' ? 'a small native transaction and a documented app interaction'
      : c.includes('privacy') ? 'a documented privacy-pool deposit and withdrawal with supported funds'
      : c.includes('card') ? 'an ordinary purchase after checking issuance/custody terms'
      : c.includes('governance') ? 'a documented vote or supported incentive allocation'
      : c === 'cex' ? 'a necessary spot trade after verifying access, custody and withdrawal terms'
      : 'one documented service operation or genuine supported order';
    actions = [
      context + ' Inspect the actual ' + category + ' service, access requirements and transaction types; do not assume it accepts yield deposits.',
      'For ' + name + ' on ' + chain + ', perform ' + operation + ' only if supported and useful; cap funding/spend at $' + budget + ' and save the receipt.',
      'Revisit ' + name + "'s " + category + ' service weekly for ' + hold + ' days; repeat for real usage only and record the operation/service receipt.',
      'On ' + name + ', avoid invented pools, artificial transaction loops and paying for unannounced points claims; use documented transaction flows.',
      'After using ' + name + ' on ' + chain + ', withdraw refundable balances or close orders; reconcile service costs and archive the activity log.',
    ];
    fees = 'up to $' + budget + ' funding/spend; service/network fees may be nonrefundable';
  }
  return actions.map((text, i) => ({
    text,
    cost: i === 0 ? 'read-only review; no deposit yet' : i === 1 ? fees
      : i === 2 ? 'position exposure if any; check fees before transacting'
      : i === 3 ? 'no extra capital for the risk check' : 'quoted ' + chain + ' exit/settlement fees; locks may delay return',
    time: i === 0 ? '15 minutes research' : i === 1 ? '15–30 minutes setup'
      : i === 2 ? '10–15 minutes per review over ' + hold + ' days; daily for open margin'
      : i === 3 ? '5 minutes before each additional action' : '15 minutes plus documented settlement',
  }));
}

/** Market observations remain separate and sort deterministically. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols.filter((p) => !isPreToken(p) && categoryKey(p.category) !== 'cex')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd || compareSlug(a.slug, b.slug))
    .slice(0, LIVE_ROWS)
    .map((p) => ({ slug: p.slug, name: p.name, category: p.category, chains: [...p.chains], tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd, change_7d: p.change_7d }));
}

export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank, slug: row.slug, name: row.name, category: row.category, chains: row.chains,
    tvl_usd: row.tvl_usd, change_7d: row.change_7d, mcap_usd: row.mcap_usd, listed_at: row.listed_at,
    age_days: row.age_days, implied_value_usd: row.implied_value_usd,
    growth_multiplier: row.model.growth_multiplier, maturity_multiplier: row.model.maturity_multiplier,
    base_multiple: row.model.base_multiple, breadth_multiplier: row.model.breadth_multiplier,
    model: row.model, farm_steps: row.farm_steps, rankable: row.rankable, exclusion_reason: row.exclusion_reason,
    confidence: row.confidence, confidence_reasons: row.confidence_reasons,
    data_completeness: row.data_completeness, effort_note: row.effort_note,
  };
}

export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const calibrated = calibrate(snapshot, model);
  const board = boardFromCalibration(snapshot, calibrated);
  const live = liveRows(snapshot);
  const watchlist = new Set(snapshot.watchlist);
  const coverage = board.filter((r) => !r.rankable).length;
  return { board, radar: {
    as_of: snapshot.as_of, source: snapshot.source, floor_usd: snapshot.floor_usd,
    model: calibrated, model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length, board_size: board.length,
    early_size: board.filter((r) => !watchlist.has(r.slug) && r.tvl_usd < snapshot.floor_usd).length,
    live_size: live.length, rows: board.map(radarRow), live,
    ranked_size: board.length - coverage, coverage_only_size: coverage,
    model_notes: [
      'Implied FDV proxy = TVL × category median market-cap/TVL × momentum × maturity × breadth; future supply, dilution and allocations are unknown.',
      'Ratios are winsorized to [0.05, 60]; categories with <3 measurable peers use the snapshot global median. Base multiple is that global median.',
      'Momentum is bounded to ±25%; listed-age factor rises from 0.65 to 1.05 in 365 days (unknown: 90); each extra distinct chain adds 2%, capped at 10%.',
      'A/B/C confidence measures completeness, TVL and age, not reward probability. Pilot budgets/review horizons confer no airdrop entitlement.',
      'Watchlist derivatives are coverage-only, rankable:false, with a $1 positive schema sentinel, not FDV. Values sort descending with slug ties.',
    ],
  } };
}

/** Missing optional observations remain unknown instead of becoming fabricated measurements. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { throw new SnapshotError('snapshot.json is not JSON'); }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !Number.isFinite(dateMs(o.as_of))) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const slugs = new Set<string>();
  const nullableText = (v: unknown): string | null => typeof v === 'string' && v.trim() ? v.trim() : null;
  const protocols = o.protocols.map((v, i): SnapshotProtocol => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError("snapshot.json's protocol " + i + ' is not an object');
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || !p.slug.trim() || typeof p.name !== 'string' || !p.name.trim() || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError("snapshot.json's protocol " + i + ' lacks a slug, a name or a TVL');
    }
    if (slugs.has(p.slug)) throw new SnapshotError('snapshot.json repeats protocol slug ' + p.slug);
    slugs.add(p.slug);
    return {
      slug: p.slug, name: p.name, category: nullableText(p.category),
      chains: Array.isArray(p.chains) ? [...new Set(p.chains.filter((c): c is string => typeof c === 'string').map((c) => c.trim()).filter(Boolean))] : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: nullableText(p.listed_at), gecko_id: nullableText(p.gecko_id), symbol: nullableText(p.symbol),
    };
  });
  return { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols, watchlist: o.watchlist as string[] };
}

/** Unchanged gate: coverage, ranks, descending values, safe positive integers and usable plans. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return 'the board misses ' + missing.length + ' watchlist slug' + (missing.length === 1 ? '' : 's') + ': ' + missing.slice(0, 5).join(', ');
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return 'rank ' + (i + 1) + ' is ' + ranks[i];
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return 'row ' + (i + 1) + ' outranks row ' + i + ' on implied value';
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return 'all ' + board.length + ' rows share the same implied value $' + board[0]!.implied_value_usd + ': a board that ranks nothing by value is not a ranking';
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return r.slug + ' has ' + steps.length + ' farm steps';
    for (const s of steps) if (s.length < 20 || s.length > 600) return r.slug + ' has a farm step of ' + s.length + ' characters';
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return r.slug + ' has implied value ' + r.implied_value_usd;
  }
  return null;
}

/** One local script; escape '<' so embedded snapshot names cannot close a script element. */
export function dataScript(radar: RadarData): string {
  return 'window.RADAR=' + JSON.stringify(radar).replace(/</g, '\\u003c') + ';\n';
}
