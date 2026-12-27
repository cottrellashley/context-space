/**
 * Says for every state of the map how it was ruled, by whom, what law it had and how much a person there made, and when.
 * `node tools/portals/land.ts` writes `land.json` and `rulers.json` into `packages/portals/src/data`.
 *
 * The sources count by countries and the map by states, so each country is tied to the state in which its capital lay in
 * that year. Where several countries were in one state, the state goes by the largest that ruled itself.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { ringOf } from '../lines.ts';
import { CODES, SOVIET, STATES, SURE, TODAY, TURNED } from './law.ts';

const HISTORY = 'packages/assets/src/history/data/';
const OUT = 'packages/portals/src/data/';
const EVIDENCE = 'tools/portals/evidence/';
const text = (file: string): string => readFileSync(file, 'utf8');
const json = <T>(file: string): T => JSON.parse(text(file)) as T;
const rows = (file: string): string[][] =>
  text(EVIDENCE + file)
    .trim()
    .split('\n')
    .slice(1)
    .map((l) => l.split(','));

interface Polity {
  readonly id: string;
  readonly name: string;
  readonly from: number;
  readonly to: number;
  readonly whole?: boolean;
}
interface Period {
  readonly from: number;
  readonly to: number;
  readonly file: string;
}
interface Borders {
  readonly lines: Parameters<typeof ringOf>[1];
  readonly spans: readonly {
    polity: string;
    from: number;
    to: number;
    rings: Parameters<typeof ringOf>[0][];
  }[];
  readonly step: number;
}
const { polities, periods } = json<{ polities: Polity[]; periods: Period[] }>(`${HISTORY}borders.json`);
/** The first year of V-Dem, and the year after the last one that is told of here. */
const [FIRST, END] = [1789, 2027];

// ---------------------------------------------------------------------------------------------- where each capital lay
type Point = readonly [x: number, y: number];
const holds = (rings: readonly (readonly Point[])[], [x, y]: Point): boolean => {
  let c = false;
  for (const ring of rings)
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [[a, b], [d, e]] = [ring[i]!, ring[j]!];
      if (b > y !== e > y && x < ((d - a) * (y - b)) / (e - b) + a) c = !c;
    }
  return c;
};
/** A capital by the sea can lie just off the coast as it is drawn, so it is looked for a little way round as well, in degrees. */
const ROUND: readonly Point[] = [0, 0.15, 0.4, 0.8].flatMap((r) =>
  r === 0
    ? [[0, 0] as const]
    : Array.from(
        { length: 12 },
        (_, i): Point => [r * Math.cos((i * Math.PI) / 6), r * Math.sin((i * Math.PI) / 6)],
      ),
);
interface Tie {
  readonly polity: string;
  readonly from: number;
  readonly to: number;
}
function ties(): Map<string, Tie[]> {
  const capitals = json<Record<string, [until: number, lon: number, lat: number][]>>(
    `${EVIDENCE}capitals.json`,
  );
  const whole = new Set(polities.filter((p) => p.whole).map((p) => p.id));
  const lands = periods
    .filter((p) => p.to > FIRST)
    .flatMap((p) => {
      const { lines, spans, step } = json<Borders>(HISTORY + p.file);
      return spans
        .filter((s) => !whole.has(s.polity))
        .map((s) => {
          const rings = s.rings.map((r) => ringOf(r, lines) as Point[]);
          const box = [Infinity, Infinity, -Infinity, -Infinity];
          for (const [x, y] of rings.flat()) {
            box[0] = Math.min(box[0]!, x);
            box[1] = Math.min(box[1]!, y);
            box[2] = Math.max(box[2]!, x);
            box[3] = Math.max(box[3]!, y);
          }
          const to = Math.min(s.to >= 2025 ? END : s.to, p.to >= 2025 ? END : p.to);
          return { polity: s.polity, from: Math.max(s.from, p.from, FIRST), to, rings, box, step };
        });
    });
  const out = new Map<string, Tie[]>();
  for (const [country, places] of Object.entries(capitals)) {
    const found: Tie[] = [];
    const has = (year: number): boolean => found.some((t) => t.from <= year && year < t.to);
    // of two that are both near, the one in which it lies counts, so the others are only asked when there is none
    for (const [dx, dy] of ROUND) {
      if (Array.from({ length: END - FIRST }, (_, i) => FIRST + i).every(has)) break;
      let start = FIRST;
      for (const [until, lon, lat] of places) {
        for (const l of lands) {
          const [from, to] = [Math.max(l.from, start), Math.min(l.to, until + 1)];
          const at: Point = [(lon + dx) / l.step, (lat + dy) / l.step];
          if (from >= to || at[0] < l.box[0]! || at[1] < l.box[1]! || at[0] > l.box[2]! || at[1] > l.box[3]!)
            continue;
          if (holds(l.rings, at)) found.push({ polity: l.polity, from, to });
        }
        start = until + 1;
      }
    }
    out.set(country, found);
  }
  return out;
}
const tied = ties();
const stateOf = (country: string, year: number): string | undefined =>
  tied.get(country)?.find((t) => t.from <= year && year < t.to)?.polity;

// ------------------------------------------------------------------------------------------------- one run after another
/** From a year to another, of which the last is not in it. What is likely has a 1 at the end. */
type Run = [from: number, to: number, is: string, likely?: 1];
class Years {
  readonly #of = new Map<string, Map<number, { is: string; likely: boolean }>>();
  put(polity: string, year: number, is: string, likely = false): void {
    if (!this.#of.has(polity)) this.#of.set(polity, new Map());
    this.#of.get(polity)!.set(year, { is, likely });
  }
  clear(polity: string, year: number): void {
    this.#of.get(polity)?.delete(year);
  }
  get runs(): Record<string, Run[]> {
    const out: Record<string, Run[]> = {};
    for (const p of polities) {
      const runs: Run[] = [];
      for (const [year, { is, likely }] of [...(this.#of.get(p.id) ?? [])].sort((a, b) => a[0] - b[0])) {
        const last = runs.at(-1);
        if (last && last[1] === year && last[2] === is && !!last[3] === likely) last[1] = year + 1;
        else runs.push(likely ? [year, year + 1, is, 1] : [year, year + 1, is]);
      }
      if (runs.length) out[p.id] = runs;
    }
    return out;
  }
}
const lasts = (p: Polity): readonly [from: number, to: number] => [p.from, p.to >= 2025 ? END : p.to + 1];

// ---------------------------------------------------------------------------------------------------------- how it was ruled
const COLONIES =
  /^(british|english|first-french|portuguese|dutch|french|german|italian|danish)-.*(colon|empire|africa|india|indies|ceylon|gold-coast|cape|algeria|indochina|mandate|company|raj)|^(portuguese|spanish)-empire|^british-raj|^dutch-(east|cape)|^belgian-congo|^new-france|^french-louisiana|^netherlands-antilles|^territory-of-papua/;
/** Their names begin like those of colonies, and they were none. */
const HOME = new Set(['german-empire', 'first-french-empire', 'second-french-empire']);
const colony = (id: string): boolean => COLONIES.test(id) && !HOME.has(id);
const REPUBLICS =
  /republic|commonwealth|greek-city|vajji|commune|swiss-confederation|(achaean|aetolian|boeotian|athenian)-(league|coalition)|athenian/;
const CROWNS =
  /kingdom|empire|sultanate|caliphate|emirate|duchy|county|dynasty|khanate|shogunate|principality|crown-of|march|tsardom|electorate|beylik|despotate|monarchy|-song$|joseon|goryeo|^kediri|norman-england|nara-japan|heian-japan|unified-silla/;
const politics = new Years();
for (const p of polities) {
  const kind = colony(p.id)
    ? 'colonial-rule'
    : REPUBLICS.test(p.id)
      ? 'republic'
      : CROWNS.test(p.id)
        ? 'monarchy'
        : undefined;
  if (!kind || p.whole) continue;
  // what a state calls itself says little of how it was ruled in our own time
  const [from, to] = lasts(p);
  for (let y = from; y < Math.min(to, 1900); y++) politics.put(p.id, y, kind, kind !== 'colonial-rule');
}
interface Rule {
  readonly from: number;
  readonly to: number;
  readonly kind: string;
  readonly ruler: string;
}
const rules = new Map<string, Rule[]>();
for (const [c, from, to, kind, ruler] of rows('rule.csv'))
  rules.set(c!, [...(rules.get(c!) ?? []), { from: +from!, to: +to!, kind: kind!, ruler: ruler! }]);
interface Income {
  readonly year: number;
  readonly income: number;
  readonly people: number;
}
const incomes = new Map<string, Income[]>();
for (const [c, year, income, people] of rows('income.csv'))
  incomes.set(c!, [...(incomes.get(c!) ?? []), { year: +year!, income: +income!, people: +people! }]);
const ruleOf = (c: string, year: number): Rule | undefined =>
  // the last year that is known holds until today
  rules.get(c)?.find((r) => r.from <= Math.min(year, 2025) && Math.min(year, 2025) <= r.to);
/** How many lived in a country, in the year nearest to this one. */
const peopleOf = (c: string, year: number): number =>
  incomes.get(c)?.reduce((a, b) => (Math.abs(b.year - year) < Math.abs(a.year - year) ? b : a)).people ?? 0;

const rulers = new Map<string, [from: number, to: number, name: string][]>();
const rule = (polity: string, from: number, to: number, name: string): void => {
  const list = rulers.get(polity) ?? [];
  const last = list.at(-1);
  if (last && last[2] === name && last[1] >= from) last[1] = to;
  else list.push([from, to, name]);
  rulers.set(polity, list);
};
const known = new Set(polities.map((p) => p.id));
{
  let states: string[] = [];
  const year = (s: string): number => (+s < 0 ? +s + 1 : +s);
  for (const line of text(`${EVIDENCE}rulers.txt`).split('\n')) {
    if (line.startsWith('= ')) {
      states = line
        .slice(2)
        .split(' | ')[0]!
        .split(' ')
        .filter((s) => known.has(s));
      continue;
    }
    const m = /^(-?\d+) (-?\d+) (.+)$/.exec(line);
    if (m) for (const s of states) rule(s, year(m[1]!), year(m[2]!), m[3]!);
  }
}

/** What a person makes in a year in a country, where it was counted not long before and not long after. */
function incomeOf(c: string, year: number): number | undefined {
  const list = incomes.get(c) ?? [];
  const after = list.findIndex((i) => i.year >= year);
  const [a, b] = after < 0 ? [list.at(-1), undefined] : [list[after - 1], list[after]];
  if (b?.year === year) return b.income;
  if (!a) return undefined;
  if (!b) return year - a.year <= 5 ? a.income : undefined;
  if (b.year - a.year > 30) return undefined;
  return a.income * (b.income / a.income) ** ((year - a.year) / (b.year - a.year));
}
const bands = json<{ id: string; kinds: { id: string; most?: number }[] }[]>(`${OUT}subjects.json`).find(
  (s) => s.id === 'economics',
)!.kinds;
const economics = new Years();
const law = new Years();
for (const { of, kinds, from, to, likely } of STATES)
  for (const id of of.split(' ')) {
    const p = polities.find((q) => q.id === id);
    if (!p) throw new Error(`There is no state ${id} on the map.`);
    const [first, end] = lasts(p);
    for (let y = Math.max(first, from ?? first); y < Math.min(end, to ?? end); y++)
      law.put(id, y, kinds, likely);
  }
const lawToday = new Map(Object.entries(TODAY).flatMap(([k, l]) => l.split(' ').map((c) => [c, k] as const)));
const byHand = new Set(STATES.flatMap((s) => s.of.split(' ')));

const countries = [...tied.keys()];
for (let year = FIRST; year < END; year++) {
  const inside = new Map<string, string[]>();
  for (const c of countries) {
    const s = stateOf(c, year);
    if (s) inside.set(s, [...(inside.get(s) ?? []), c]);
  }
  for (const [polity, all] of inside) {
    const large = all.sort((a, b) => peopleOf(b, year) - peopleOf(a, year));
    const free = large.filter((c) => (ruleOf(c, year)?.kind ?? 'colonial-rule') !== 'colonial-rule');
    const [first] = free;
    if (colony(polity)) {
      // some countries in it may have governed themselves by then, but the map does not draw them apart
      politics.put(polity, year, 'colonial-rule');
    } else if (first) {
      const r = ruleOf(first, year)!;
      if (r.kind) politics.put(polity, year, r.kind);
      else politics.clear(polity, year);
      if (r.ruler) rule(polity, year, year + 1, r.ruler);
    } else if (large.some((c) => ruleOf(c, year)?.kind === 'colonial-rule'))
      politics.put(polity, year, 'colonial-rule');

    const main = first ?? large[0]!;
    const sum = large.reduce((n, c) => n + peopleOf(c, year), 0);
    const income = incomeOf(main, year);
    if (income !== undefined && peopleOf(main, year) * 2 >= sum)
      economics.put(polity, year, bands.find((b) => income < (b.most ?? Infinity))!.id);

    if (!first || byHand.has(polity)) continue;
    const soviet = SOVIET.some(([c, from, to]) => c === first && from <= year && year < to);
    const now = lawToday.get(first);
    if (soviet) law.put(polity, year, 'socialist');
    else if (now && year >= (TURNED[first] ?? FIRST)) {
      const since = CODES[first];
      // before its first code nobody has written down here what a country went by
      if (since === undefined || year >= since)
        law.put(polity, year, now, since === undefined && year < SURE);
    }
  }
}

const land = { politics: politics.runs, law: law.runs, economics: economics.runs };
const lines = (o: object): string =>
  Object.entries(o)
    .map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`)
    .join(',\n');
writeFileSync(
  `${OUT}land.json`,
  `{\n${Object.entries(land)
    .map(([k, v]) => `"${k}":{\n${lines(v)}}`)
    .join(',\n')}\n}\n`,
);
writeFileSync(`${OUT}rulers.json`, `{\n${lines(Object.fromEntries(rulers))}\n}\n`);
for (const [k, v] of Object.entries(land)) console.log(k, Object.keys(v).length, 'states');
console.log('rulers', rulers.size, 'states');
