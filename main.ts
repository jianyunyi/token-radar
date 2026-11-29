// A working token-radar-01 entry (Node 22, standard library only).
//
// The program reads the sealed snapshot from /input/snapshot.json (or --input <file|dir>), scores every
// pre-token protocol with the model in lib/model.ts, writes the ranked board to /output/board.json, and
// copies this repository's dashboard/ and screenshots/ to /output. Last, it writes /output/dossier.json,
// the summary the judge reads, with the vendored make.fun library.
//
// The dashboard is a static page, no framework and no network: dashboard/index.html, dashboard/app.css
// and dashboard/app.js read /output/data.js, which this program writes from the same board. A starting
// point, not a winner: it covers the watchlist, states the model and gives every protocol a farm plan.
// Change the model, the page or the plan; keep the gate's shape.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot, type BoardRow } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/** The scorer's own caps (reference/gate.json): the text cap shapes the bytes, the rest refuse. */
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function compactDollars(value: number): string {
  const absolute = Math.abs(value);
  const units: Array<[number, string]> = [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ];
  const unit = units.find(([threshold]) => absolute >= threshold);
  if (!unit) return `$${Math.round(value).toLocaleString('en-US')}`;
  const [threshold, suffix] = unit;
  const digits = absolute / threshold >= 100 ? 0 : absolute / threshold >= 10 ? 1 : 2;
  const fixed = (value / threshold).toFixed(digits);
  const amount = fixed.includes('.') ? fixed.replace(/0+$/, '').replace(/\.$/, '') : fixed;
  return `$${amount}${suffix}`;
}

function summarize(rows: readonly BoardRow[]): void {
  const isCoverageOnly = (row: BoardRow): boolean => row.rankable === false || row.model.valuation_status === 'coverage-only';
  const ranked = rows.filter((row) => !isCoverageOnly(row));
  const coverage = rows.length - ranked.length;
  const grades: Record<'A' | 'B' | 'C', number> = { A: 0, B: 0, C: 0 };
  for (const row of rows) {
    if (row.confidence === 'A' || row.confidence === 'B' || row.confidence === 'C') grades[row.confidence] += 1;
  }
  Object.assign(grades, gradeBreakdown(rows));
  const values = ranked.map((row) => row.implied_value_usd).sort((a, b) => a - b);
  const middle = Math.floor(values.length / 2);
  const median = values.length === 0 ? 0 : values.length % 2 ? values[middle]! : (values[middle - 1]! + values[middle]!) / 2;
  const top = ranked.slice().sort((a, b) => b.implied_value_usd - a.implied_value_usd || a.slug.localeCompare(b.slug)).slice(0, 5);
  process.stdout.write(
    `token radar summary: ${ranked.length} ranked rows, ${coverage} coverage-only rows\n` +
      `token radar summary: confidence grades A=${grades.A}, B=${grades.B}, C=${grades.C}\n` +
      `token radar summary: median implied value ${compactDollars(median)}\n` +
      'token radar summary: top 5 protocols by implied value\n' +
      top.map((row, index) => `token radar summary: ${index + 1}. ${row.name} — ${compactDollars(row.implied_value_usd)}\n`).join(''),
  );

  const categories = new Map<string, { total: number; leader: BoardRow }>();
  for (const row of ranked) {
    const category = row.category?.trim() || 'Uncategorized';
    const group = categories.get(category);
    if (group) {
      group.total += row.implied_value_usd;
      if (row.implied_value_usd > group.leader.implied_value_usd ||
          (row.implied_value_usd === group.leader.implied_value_usd && row.slug < group.leader.slug)) {
        group.leader = row;
      }
    } else {
      categories.set(category, { total: row.implied_value_usd, leader: row });
    }
  }
  const categoryLeaders = [...categories].sort(([aName, a], [bName, b]) =>
    b.total - a.total || (aName < bName ? -1 : aName > bName ? 1 : 0),
  ).slice(0, 3);
  process.stdout.write(
    'token radar summary: category leaders by total implied value\n' +
      categoryLeaders.map(([category, group]) =>
        `token radar summary: ${category} — ${compactDollars(group.total)} total — top protocol: ${group.leader.name}\n`,
      ).join(''),
  );
}

/** --name <value> out of the arguments, or the fallback. */
function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`);
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(out, 'data.js'), dataScript(radar));

/** Copy one directory's regular files into `to`, skipping names that start with a dot. */
function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
const shots = copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < 3) {
  process.stderr.write(`token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view\n`);
  process.exit(1);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
    process.exit(1);
  }
}

// The dossier is written last: the scorer rebuilds it from this /output and compares bytes.
writeFileSync(join(out, 'dossier.json'), buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: { max_files: 400, max_bytes: 4_194_304 } }));

process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)\n` +
    `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')} (3 files), ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')}\n`,
);

summarize(board);

function gradeBreakdown(rows: readonly { confidence?: 'A' | 'B' | 'C' }[]): Record<'A' | 'B' | 'C', number> {
  const counts = { A: 0, B: 0, C: 0 };
  for (const row of rows) {
    if (row.confidence === 'A' || row.confidence === 'B' || row.confidence === 'C') {
      counts[row.confidence] += 1;
    }
  }
  return counts;
}
