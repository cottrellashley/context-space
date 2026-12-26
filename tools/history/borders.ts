/**
 * Makes the borders of states and how far each reached from Cliopatria.
 *
 *   git clone --depth 1 https://github.com/Seshat-Global-History-Databank/cliopatria /somewhere/cliopatria
 *   git clone --depth 1 https://github.com/nvkelso/natural-earth-vector /somewhere/natural-earth
 *   node tools/history/borders.ts /somewhere/cliopatria /somewhere/natural-earth
 *
 * It unzips and simplifies in a folder of its own under the system's temporary folder. The lines are simplified by
 * mapshaper, which keeps a border that two states share the same for both. It is fetched by npx and is not a part of
 * this repository.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { Lines } from '../lines.ts';
import { deltas, turnedRight } from '../rings.ts';
import { countriesIn, regionOf } from './regions.ts';

type Point = [number, number];
interface Row {
  readonly Name: string;
  readonly FromYear: number;
  readonly ToYear: number;
  readonly Area: number;
  readonly Type: 'POLITY' | 'RELATION';
  readonly Components: string;
  readonly MemberOf: string;
}
interface Feature<P> {
  readonly properties: P;
  readonly geometry:
    | { readonly type: 'Polygon'; readonly coordinates: Point[][] }
    | { readonly type: 'MultiPolygon'; readonly coordinates: Point[][][] };
}
interface Span {
  readonly polity: string;
  readonly from: number;
  readonly to: number;
  readonly rings: number[][];
}

const STEP = 0.01;
const DETAIL = 3000; // metres
const HEAVIEST = 150_000; // bytes of a period, zipped
const MAPSHAPER = 'mapshaper@0.8.32';
const LAST = 2024; // the last year the source covers
const NOW = 2026; // the engine's today

const [cliopatria, naturalEarth] = process.argv.slice(2);
if (!cliopatria || !naturalEarth) throw new Error('Say where Cliopatria is, and where Natural Earth is.');
const out = new URL('../../packages/assets/src/history/data/', import.meta.url).pathname;
const work = mkdtempSync(join(tmpdir(), 'borders-'));

execFileSync('unzip', ['-q', join(cliopatria, 'cliopatria.geojson.zip'), 'cliopatria.geojson', '-d', work]);
const all: Feature<Row>[] = JSON.parse(readFileSync(join(work, 'cliopatria.geojson'), 'utf8')).features;
const commit = execFileSync('git', ['-C', cliopatria, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();

/** The source writes 1 BC as -1, or in a few rows as 0. Astronomers count it as 0. */
const year = (y: number): number => (y < 0 ? y + 1 : y);
const begins = (row: Row): number => year(row.FromYear);
/** A row counts its last year in. A span stops where the next begins. What is there in the last year is there today. */
const ends = (row: Row): number => (row.ToYear >= LAST ? NOW : year(row.ToYear) + 1);

/** A name in brackets is a whole made of others: an empire with its colonies. An alliance is not a state. */
const isWhole = (name: string): boolean => name.startsWith('(');
const plain = (name: string): string => (isWhole(name) ? name.slice(1, -1) : name);
const slug = (name: string): string =>
  plain(name)
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/['’ʻʿʾ`]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
/** The accent is all that tells the state of Hán from the state of Han, so it is kept in words. */
const APART: Readonly<Record<string, string>> = { Hán: 'han-of-the-eighteen-kingdoms' };
const idOf = (name: string): string => APART[name] ?? (isWhole(name) ? `${slug(name)}-whole` : slug(name));

const states = all.filter((f) => f.properties.Type === 'POLITY');
const leaves = states.filter((f) => !f.properties.Components);
const wholes = new Set(states.filter((f) => f.properties.Components).map((f) => f.properties.Name));

const names = new Map<string, string>();
for (const { properties: p } of states) {
  const id = idOf(p.Name);
  if (names.has(id) && names.get(id) !== p.Name)
    throw new Error(`${p.Name} and ${names.get(id)} are both ${id}`);
  names.set(id, p.Name);
}

// Simplify every outline at once, so that a line two outlines share stays shared.
writeFileSync(
  join(work, 'in.geojson'),
  JSON.stringify({
    type: 'FeatureCollection',
    features: leaves.map((f, n) => ({ type: 'Feature', properties: { n }, geometry: f.geometry })),
  }),
);
execFileSync(
  'npx',
  // biome-ignore format: one step to a line
  ['--yes', MAPSHAPER, join(work, 'in.geojson'), 'snap-interval=0.001',
    '-simplify', 'visvalingam', 'weighted', `interval=${DETAIL}`, 'keep-shapes',
    '-o', `precision=${STEP}`, join(work, 'out.geojson')],
  {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, NODE_OPTIONS: '--max-old-space-size=8000' },
  },
);
const simple: Feature<{ n: number }>[] = JSON.parse(readFileSync(join(work, 'out.geojson'), 'utf8')).features;

const ringsOf = (g: Feature<unknown>['geometry'] | null): number[][] => {
  if (!g) return [];
  const polygons = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  return polygons.flatMap((rings) =>
    rings.map((ring, i) => deltas(turnedRight(ring, i > 0), STEP)).filter((r) => r.length >= 8),
  );
};

const spans: Span[] = [];
for (const f of simple) {
  const row = leaves[f.properties.n]!.properties;
  const rings = ringsOf(f.geometry);
  if (!rings.length) throw new Error(`${row.Name} in ${row.FromYear} has lost its outline`);
  spans.push({ polity: idOf(row.Name), from: begins(row), to: ends(row), rings });
}
spans.sort((a, b) => a.polity.localeCompare(b.polity, 'en') || a.from - b.from);
const merged: Span[] = [];
for (const s of spans) {
  const last = merged.at(-1);
  if (
    last &&
    last.polity === s.polity &&
    last.to === s.from &&
    JSON.stringify(last.rings) === JSON.stringify(s.rings)
  )
    merged[merged.length - 1] = { ...last, to: s.to };
  else merged.push(s);
}

// Cut time into files that a phone can fetch, at round years.
const source = { sources: ['bennett-2025'] };
const periodFile = (from: number, to: number): string => {
  // What only touches a period is in it too: one state gives way to the next across the edge between two files.
  const here = merged.filter((s) => s.from <= to && s.to >= from).sort((a, b) => a.from - b.from);
  const shared = new Lines();
  for (const s of here) for (const ring of s.rings) shared.see(ring);
  const spans = here.map((s) => ({ ...s, rings: s.rings.map((ring) => shared.add(ring)) }));
  return JSON.stringify({
    format: 'borders@1',
    time: 'year',
    ...source,
    step: STEP,
    from,
    to,
    lines: shared.lines,
    spans,
  });
};
const first = Math.min(...merged.map((s) => s.from));
const cuts = [first];
while (cuts.at(-1)! < NOW) {
  const from = cuts.at(-1)!;
  const round = from < 1500 ? 100 : from < 1900 ? 50 : 25;
  let to = Math.floor(from / round) * round + round;
  while (to < NOW && gzipSync(periodFile(from, Math.min(to + round, NOW))).length <= HEAVIEST) to += round;
  cuts.push(Math.min(to, NOW));
}

mkdirSync(out, { recursive: true });
for (const old of readdirSync(out)) if (/^borders.*\.json$|^reach\.json$/.test(old)) rmSync(join(out, old));
const periods = cuts.slice(1).map((to, i) => {
  const from = cuts[i]!;
  const file = `borders-${String(i + 1).padStart(2, '0')}.json`;
  const text = periodFile(from, to);
  writeFileSync(join(out, file), `${text}\n`);
  console.log(file, from, to, `${Math.round(gzipSync(text).length / 1000)} kB zipped`);
  return { from, to, file };
});

// The states, and how far each reached.
const countries = countriesIn(naturalEarth);
const reach: Record<string, number[]> = {};
const polities = [...names]
  .map(([id, name]) => {
    const rows = states
      .filter((f) => f.properties.Name === name)
      .sort((a, b) => a.properties.FromYear - b.properties.FromYear);
    const line: number[] = [];
    let end: number | undefined;
    for (const { properties: p } of rows) {
      if (end !== undefined && end < begins(p)) line.push(end, 0);
      const km2 = Math.round(p.Area);
      if (line.at(-1) !== km2) line.push(begins(p), km2);
      end = ends(p);
    }
    if (end! < NOW) line.push(end!, 0);
    reach[id] = line;
    const of = [...new Set(rows.flatMap((f) => f.properties.MemberOf.split(';')))].filter((n) =>
      wholes.has(n),
    );
    return {
      id,
      name: plain(name),
      region: regionOf(id, ringsOfDegrees(rows[0]!.geometry), countries),
      from: begins(rows[0]!.properties),
      to: end!,
      ...(isWhole(name) ? { whole: true } : {}),
      ...(of.length ? { of: of.map(idOf) } : {}),
    };
  })
  .sort((a, b) => a.from - b.from || a.id.localeCompare(b.id, 'en'));

function ringsOfDegrees(g: Feature<unknown>['geometry']): Point[][] {
  return (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((p) => p[0]!);
}

const head = { format: 'borders@1', time: 'year', ...source, made: { from: 'cliopatria', commit } };
writeFileSync(join(out, 'borders.json'), `${JSON.stringify({ ...head, periods, polities })}\n`);
writeFileSync(join(out, 'reach.json'), `${JSON.stringify({ ...head, format: 'reach@1', reach })}\n`);
rmSync(work, { recursive: true });
console.log(`${polities.length} states, ${merged.length} outlines`);
