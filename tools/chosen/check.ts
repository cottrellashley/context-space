import { readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

export type Sure = 'measured' | 'modelled' | 'guess';
export interface Point {
  at: number;
  /** null: from here on it has none, as a black hole has no surface. */
  value: number | null;
  low?: number | null;
  high?: number | null;
  sure: Sure;
  source: string[] | string | null;
  note?: string | null;
}
export interface Stage {
  id: string;
  name: string;
  at: number;
  looks: string;
  say: string;
  look: string;
  read: string;
  watch: number;
  source: string[];
  sure: Sure;
  dispute: string | null;
}
export interface Thing {
  id: string;
  name: string;
  type: string;
  kind: string;
  real: string | null;
  say: string;
  within: string | null;
  began: number;
  between: [number, number];
  /** For what stands for its kind: when there were first such things. */
  since?: { at: number; sure: Sure; source: string[]; note: string };
  ends: number | null;
  before: { from: number; to: number; show: string; across: number; say: string }[];
  amounts: Record<string, { between: 'log' | 'linear'; points: Point[] }>;
  colours?: { at: number; hex: string; note?: string }[];
  stages: Stage[];
}
export interface Evidence {
  about: string;
  sources: Record<string, { cite: string; url: string; licence: string | null; read: string }>;
  things: Thing[];
}

export const TYPES = ['universe', 'galaxy', 'system', 'star', 'black-hole', 'planet', 'moon', 'small'];
export const LOOKS =
  'gas-cloud disc star giant-star burst white-dwarf neutron-star black-hole molten rock ocean ice cloud gas-bands fog galaxy'.split(
    ' ',
  );
const AMOUNTS = ['across', 'kelvin', 'light', 'mass', 'cloud'];
const SURE = ['measured', 'modelled', 'guess'];
const READ = ['full', 'abstract', 'search-snippet', 'dataset'];
const folder = join(import.meta.dirname, 'evidence');

export function evidence(): Record<string, Evidence> {
  const files = readdirSync(folder).filter((f) => f.endsWith('.json'));
  return Object.fromEntries(
    files.map((f) => [basename(f, '.json'), JSON.parse(readFileSync(join(folder, f), 'utf8'))]),
  );
}

/** Everything that is wrong with one file. `ids` are all the things that can be named. */
export function problemsIn(file: Evidence, ids: ReadonlySet<string>): string[] {
  const out: string[] = [];
  const used = new Set<string>();
  const words = (where: string, text: string | null | undefined) => {
    if (text && /[—–→·!*]/.test(text))
      out.push(`${where}: has a dash, arrow, dot, exclamation mark or star: ${text.slice(0, 60)}`);
  };
  const sourced = (where: string, source: string[] | string | null, sure: string) => {
    const list = source === null ? [] : typeof source === 'string' ? [source] : source;
    if (!SURE.includes(sure)) out.push(`${where}: sure is ${sure}`);
    if (!list.length && sure !== 'guess') out.push(`${where}: ${sure}, with no source`);
    for (const s of list) {
      used.add(s);
      if (!file.sources[s]) out.push(`${where}: no source called ${s}`);
    }
    if (sure !== 'guess' && list.length && list.every((s) => file.sources[s]?.read === 'search-snippet'))
      out.push(`${where}: ${sure}, but only on a search snippet`);
  };
  const falls = (where: string, dates: number[]) =>
    dates.forEach((d, i) => {
      if (!Number.isFinite(d)) out.push(`${where}: a date is not a number`);
      if (i && d >= dates[i - 1]!) out.push(`${where}: ${d} does not come after ${dates[i - 1]}`);
    });
  for (const [key, s] of Object.entries(file.sources))
    if (!READ.includes(s.read) || !s.url || !s.cite) out.push(`source ${key}: not complete`);

  for (const t of file.things) {
    const w = t.id;
    if (!/^[a-z][a-z0-9-]*$/.test(t.id)) out.push(`${w}: not a good id`);
    if (!TYPES.includes(t.type)) out.push(`${w}: type is ${t.type}`);
    if (!t.kind || !t.name) out.push(`${w}: no kind or name`);
    if (t.say.split(/\s+/).length > 12) out.push(`${w}: say has more than twelve words`);
    words(w, t.say);
    if (t.within !== null && !ids.has(t.within)) out.push(`${w}: is in ${t.within}, which is not a thing`);
    if (!(t.between[0] >= t.began && t.began >= t.between[1]))
      out.push(`${w}: began is not between its limits`);
    if (t.ends !== null && t.ends >= t.began) out.push(`${w}: ends before it begins`);

    if (!t.before.length && t.id !== 'universe') out.push(`${w}: does not say what to show before it`);
    t.before.forEach((b, i) => {
      if (!ids.has(b.show)) out.push(`${w}: shows ${b.show} before it, which is not a thing`);
      if (!(b.from > b.to) || !(b.across > 0)) out.push(`${w}: before ${b.show} is not a span with a width`);
      if (b.to !== (t.before[i + 1]?.from ?? t.began)) out.push(`${w}: before ${b.show} leaves a gap`);
      words(`${w} before`, b.say);
    });

    if (t.since) {
      if (!(t.since.at >= t.began)) out.push(`${w}: is older than the first of its kind`);
      if (!t.since.note) out.push(`${w} since: no note`);
      sourced(`${w} since`, t.since.source, t.since.sure);
      words(`${w} since`, t.since.note);
    }

    if (!t.amounts.across) out.push(`${w}: has no size`);
    for (const [name, a] of Object.entries(t.amounts)) {
      if (!AMOUNTS.includes(name)) out.push(`${w}: no amount is called ${name}`);
      falls(
        `${w} ${name}`,
        a.points.map((p) => p.at),
      );
      for (const p of a.points) {
        const here = `${w} ${name} at ${p.at}`;
        if (p.value !== null) {
          if (!Number.isFinite(p.value) || (a.between === 'log' && p.value <= 0))
            out.push(`${here}: value is ${p.value}`);
          if ((p.low ?? p.value) > p.value || (p.high ?? p.value) < p.value)
            out.push(`${here}: is outside its own range`);
        } else if (name === 'across') out.push(`${here}: has no size`);
        if (p.at < 0 && p.sure === 'measured') out.push(`${here}: the future is not measured`);
        sourced(here, p.source, p.sure);
        words(here, p.note);
      }
    }
    if (t.colours)
      falls(
        `${w} colours`,
        t.colours.map((c) => c.at),
      );
    for (const c of t.colours ?? [])
      if (!/^#[0-9a-f]{6}$/.test(c.hex)) out.push(`${w}: ${c.hex} is not a colour`);

    falls(
      `${w} stages`,
      t.stages.map((s) => s.at),
    );
    if (t.stages[0]?.at !== t.began) out.push(`${w}: its first stage does not start when it began`);
    const seen = new Set<string>();
    for (const s of t.stages) {
      const here = `${w}/${s.id}`;
      if (seen.has(s.id)) out.push(`${here}: twice`);
      seen.add(s.id);
      if (!LOOKS.includes(s.looks)) out.push(`${here}: looks like ${s.looks}`);
      if (!(s.watch >= 2 && s.watch <= 20)) out.push(`${here}: watch is ${s.watch}`);
      for (const k of ['name', 'say', 'look', 'read'] as const) {
        if (!s[k]) out.push(`${here}: no ${k}`);
        words(`${here} ${k}`, s[k]);
      }
      words(`${here} dispute`, s.dispute);
      if (s.at < 0 && s.sure === 'measured') out.push(`${here}: the future is not measured`);
      sourced(here, s.source, s.sure);
      if (!t.amounts.across?.points.some((p) => p.at === s.at))
        out.push(`${here}: has no size when it starts`);
    }
  }
  for (const key of Object.keys(file.sources)) if (!used.has(key)) out.push(`source ${key}: nothing uses it`);
  return out;
}

/** Everything on the list, in order of worth within each type. A file may name one before it is written. */
export const LIST = [
  ...['universe', 'galaxy', 'solar-system'],
  ...['sun', 'supergiant', 'red-dwarf', 'neutron-star', 'white-dwarf', 'black-hole', 'sagittarius-a'],
  ...[
    'earth',
    'mars',
    'venus',
    'exoplanet',
    'jupiter',
    'saturn',
    'hot-jupiter',
    'mercury',
    'neptune',
    'uranus',
  ],
  ...['moon', 'comet', 'asteroid'],
];

if (process.argv[1] && import.meta.filename === process.argv[1]) {
  const only = process.argv.slice(2).map((f) => basename(f, '.json'));
  let count = 0;
  let bad = 0;
  for (const [name, file] of Object.entries(evidence())) {
    if (only.length && !only.includes(name)) continue;
    count += file.things.length;
    for (const p of problemsIn(file, new Set(LIST))) {
      bad++;
      console.log(`${name}: ${p}`);
    }
  }
  console.log(`${count} things, ${bad} problems`);
  if (bad) process.exitCode = 1;
}
