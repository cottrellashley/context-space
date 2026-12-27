/**
 * Says whose the islands are that the maps of the nations leave out.
 *
 *     node tools/history/islands.ts path/to/countries-10m.json
 *
 * The maps of our time have outlines of their own for the larger lands only. An island near a shore is painted with the nation
 * it lies next to, which is right for most of them. The others are looked up on Natural Earth's map of today's countries, as
 * the npm package world-atlas has it, and written to islands.json with their outlines. A country is told by a spot on its main
 * land, so that its islands belong to whoever had that spot, such as the Soviet Union before Russia.
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { ashore, ISLANDS, Water } from '../../apps/universe/src/hems.ts';
import { area, closed, plainer, seat, steps, widened } from '../../apps/universe/src/shapes.ts';

type Ring = number[];
interface Country {
  readonly name: string;
  /** Each part of it: its outline, and the holes in that. */
  readonly parts: readonly (readonly Ring[])[];
}

const DATA = new URL('../../packages/', import.meta.url);
const read = (path: string) => JSON.parse(readFileSync(new URL(path, DATA), 'utf8'));
const BORDERS = 'assets/src/history/data/';
/** Smaller islands than this are left out, and larger ones have outlines on the maps of the nations. In square kilometres. */
const [LEAST, MOST] = [2, 20_000];
/** An island is found on the other map if that has land no further from it than this, in degrees. */
const NEAR = 0.12;
/** The outlines are this fine, and go so far out over the shore, in degrees. */
const [FINE, OVER, STEP] = [0.012, 0.015, 0.01];
/** Our time begins here. */
const SINCE = 1950;
/** Lands that are a part of another country, or belong to it, by the names on the other map. */
const OF: Readonly<Record<string, string>> = {
  'Fr. Polynesia': 'France',
  'Fr. S. Antarctic Lands': 'France',
  'Wallis and Futuna Is.': 'France',
  'St. Pierre and Miquelon': 'France',
  'St-Martin': 'France',
  'St-Barthélemy': 'France',
  'New Caledonia': 'France',
  'Clipperton I.': 'France',
  'American Samoa': 'United States of America',
  Guam: 'United States of America',
  'N. Mariana Is.': 'United States of America',
  'U.S. Minor Outlying Is.': 'United States of America',
  'U.S. Virgin Is.': 'United States of America',
  'Heard I. and McDonald Is.': 'Australia',
  'Norfolk Island': 'Australia',
  'Ashmore and Cartier Is.': 'Australia',
  'Coral Sea Is.': 'Australia',
  'Indian Ocean Ter.': 'Australia',
  Åland: 'Finland',
  Macao: 'China',
  // the nation of these on our maps is the one that has the Falkland Islands too
  'Turks and Caicos Is.': 'Falkland Is.',
  'Cayman Is.': 'Falkland Is.',
  'British Virgin Is.': 'Falkland Is.',
  'Br. Indian Ocean Ter.': 'Falkland Is.',
  'Pitcairn Is.': 'Falkland Is.',
  'Saint Helena': 'Falkland Is.',
  Montserrat: 'Falkland Is.',
  Anguilla: 'Falkland Is.',
};

/**
 * Main land that the maps leave out as well: the far tip of Siberia, for they end at 180 degrees. It belongs to whoever has the
 * land on the other side of that line, at all times.
 */
const TIPS = [
  {
    name: 'Chukotka beyond 180 degrees',
    at: [178, 67],
    since: -10_000,
    ring: [-180, 61.5, -175, 63.9, -172.5, 64.1, -169.02, 65.6, -169.02, 66.4, -174, 68, -180, 70],
  },
] as const;

const D = Math.PI / 180;
const KM2 = 111.195 ** 2;
const boxOf = (r: Ring): [number, number, number, number] => {
  const b: [number, number, number, number] = [1e9, 1e9, -1e9, -1e9];
  for (let i = 0; i < r.length; i += 2) {
    [b[0], b[2]] = [Math.min(b[0], r[i]!), Math.max(b[2], r[i]!)];
    [b[1], b[3]] = [Math.min(b[1], r[i + 1]!), Math.max(b[3], r[i + 1]!)];
  }
  return b;
};
const within = ([w, s, e, n]: readonly number[], x: number, y: number, by = 0): boolean =>
  x >= w! - by / Math.max(0.05, Math.cos(y * D)) &&
  x <= e! + by / Math.max(0.05, Math.cos(y * D)) &&
  y >= s! - by &&
  y <= n! + by;
/** Some outlines that belong together, with their sides sorted by how far north they lie. */
class Outline {
  static readonly TALL = 0.25;
  readonly box: readonly number[];
  readonly #sides = new Map<number, Ring>();
  constructor(rings: readonly Ring[]) {
    this.box = boxOf(rings.flat());
    for (const r of rings)
      for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) {
        const [x, y, u, v] = [r[k]!, r[k + 1]!, r[i]!, r[i + 1]!];
        for (let b = this.#row(Math.min(y, v)); b <= this.#row(Math.max(y, v)); b++) {
          const own = this.#sides.get(b) ?? [];
          this.#sides.set(b, own);
          own.push(x, y, u, v);
        }
      }
  }
  #row(y: number): number {
    return Math.floor(y / Outline.TALL);
  }
  has(x: number, y: number): boolean {
    if (!within(this.box, x, y)) return false;
    const own = this.#sides.get(this.#row(y)) ?? [];
    let odd = false;
    for (let i = 0; i < own.length; i += 4) {
      const [a, b, c, d] = [own[i]!, own[i + 1]!, own[i + 2]!, own[i + 3]!];
      if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) odd = !odd;
    }
    return odd;
  }
  /** How far the nearest corner is, or `most` if none is nearer. */
  far(x: number, y: number, most: number): number {
    if (!within(this.box, x, y, most)) return most;
    const flat = Math.max(0.05, Math.cos(y * D));
    let best = most;
    for (let b = this.#row(y - most); b <= this.#row(y + most); b++) {
      const own = this.#sides.get(b) ?? [];
      for (let i = 0; i < own.length; i += 4)
        best = Math.min(best, Math.hypot((own[i]! - x) * flat, own[i + 1]! - y));
    }
    return best;
  }
}

/** Today's countries. The file has their borders as steps that two of them share. */
function countries(path: string): Country[] {
  const { arcs, transform, objects } = JSON.parse(readFileSync(path, 'utf8'));
  const [[kx, ky], [ox, oy]] = [transform.scale, transform.translate];
  const lines = (arcs as [number, number][][]).map((arc) => {
    let [x, y] = [0, 0];
    return arc.map(([dx, dy]) => {
      [x, y] = [x + dx, y + dy];
      return [x * kx + ox, y * ky + oy] as const;
    });
  });
  const ring = (some: number[]): Ring =>
    some.flatMap((n) => (n < 0 ? [...lines[~n]!].reverse() : lines[n]!).slice(0, -1).flat());
  return objects.countries.geometries.map(
    (g: { type: string; arcs: number[][][] | number[][]; properties: { name: string } }) => ({
      name: g.properties.name,
      parts: ((g.type === 'Polygon' ? [g.arcs] : g.arcs) as number[][][]).map((part) => part.map(ring)),
    }),
  );
}

/** Every island of the fine coasts, as a ring with land on its left. The squares cut some of them, and their parts are joined. */
function islands(): Ring[] {
  const { step } = read('nature/src/data/coasts.json');
  const out: Ring[] = [];
  const open = new Map<string, Ring>();
  const key = (x: number, y: number): string => `${Math.round(x / step)} ${Math.round(y / step)}`;
  for (const file of readdirSync(new URL('nature/src/data/coasts/', DATA))) {
    if (!file.endsWith('.json')) continue;
    for (const [of, points] of read(`nature/src/data/coasts/${file}`).lines as [number, Ring][]) {
      if (of !== 1) continue;
      const line = steps(points, step);
      if (key(line[0]!, line[1]!) === key(line.at(-2)!, line.at(-1)!)) out.push(line.slice(0, -2));
      else open.set(key(line[0]!, line[1]!), line);
    }
  }
  // what begins at the edge of the map ends there too, and is closed along it. All else comes round again
  const edge = (k: string): boolean => Math.abs(Number(k.split(' ')[0])) === Math.round(180 / step);
  for (const cut of [true, false])
    for (const first of [...open.keys()].filter((k) => edge(k) === cut)) {
      const whole = [...(open.get(first) ?? [])];
      open.delete(first);
      const end = (): string => key(whole.at(-2)!, whole.at(-1)!);
      while (whole.length && end() !== first) {
        const next = open.get(end());
        if (!next) break;
        open.delete(end());
        whole.push(...next.slice(2));
      }
      if (whole.length && end() === first) out.push(whole.slice(0, -2));
      else if (cut && whole.length && edge(end())) out.push(whole);
    }
  return out;
}

/** The nations of a year, each with its outlines. */
function nations(year: number) {
  const { periods } = read(`${BORDERS}borders.json`);
  const own = periods.find((p: { from: number; to: number }) => p.from <= year && p.to > year);
  const data = read(BORDERS + own.file);
  const lines = data.lines.map((l: Ring) => steps(l, data.step)) as Ring[];
  const ring = (some: number[]): Ring =>
    some.flatMap((l) => {
      const line = lines[l < 0 ? ~l : l]!;
      const n = line.length / 2;
      return Array.from({ length: n - 1 }, (_, i) => (l < 0 ? n - 1 - i : i)).flatMap((k) => [
        line[k * 2]!,
        line[k * 2 + 1]!,
      ]);
    });
  return (data.spans as { polity: string; from: number; to: number; rings: number[][] }[])
    .filter((s) => s.from <= year && (s.to > year || s.to >= 2025))
    .map(({ polity, rings }) => {
      const some = rings.map(ring).filter((r) => r.length >= 6);
      return { polity, rings: some, outline: new Outline(some) };
    });
}
type Nations = ReturnType<typeof nations>;
const whose = (all: Nations, x: number, y: number): string | undefined =>
  all.find((n) => n.outline.has(x, y))?.polity;

/** An outline with fewer corners. The smaller an island is, the finer that has to be for it to keep its size. */
function plain(ring: Ring): Ring {
  const flat = Math.max(0.05, Math.cos(ring[1]! * D));
  const half = Math.floor(ring.length / 4) * 2;
  for (let fine = FINE; fine > FINE / 40; fine /= 2) {
    // both halves of it, so that a ring keeps its form
    const some = [
      ...plainer(ring.slice(0, half + 2), fine, flat).slice(0, -2),
      ...plainer([...ring.slice(half), ...ring.slice(0, 2)], fine, flat).slice(0, -2),
    ];
    if (some.length >= 6 && area(some) > 0.7 * area(ring)) return some;
  }
  return ring;
}

/** An outline as the file has it: its first point, and then the steps from one to the next. */
function stepsOf(ring: readonly number[]): Ring {
  const points = ring.map((v) => Math.round(v / STEP));
  return points.map((v, i) => (i < 2 ? v : v - points[i - 2]!));
}

function main(path: string): void {
  const today = read('assets/src/earth/data/today.json');
  const water = new Water(
    today.shapes
      .filter((s: { kind: string }) => s.kind === 'coast' || s.kind === 'lake')
      .map((s: { ring: Ring }) => closed(steps(s.ring, today.step))),
  );
  const world = countries(path).map((c) => ({ ...c, outlines: c.parts.map((p) => new Outline(p)) }));
  const now = nations(2025);
  const then = [1950, 1960, 1970, 1980, 1990, 2000, 2010].map(nations);

  /** The country that has a spot, or the one that has land nearest to it. */
  const countryAt = (x: number, y: number): string | undefined => {
    let [best, name]: [number, string | undefined] = [NEAR, undefined];
    for (const c of world)
      for (const o of c.outlines) {
        if (o.has(x, y)) return c.name;
        const far = o.far(x, y, best);
        if (far < best) [best, name] = [far, c.name];
      }
    return name;
  };
  /** A spot on the main land of a country that some nation has on every map of our time, or on most of them. */
  const seats = new Map<string, readonly [number, number] | undefined>();
  const seatOf = (name: string): readonly [number, number] | undefined => {
    if (seats.has(name)) return seats.get(name);
    const parts = [...world.find((c) => c.name === name)!.parts].sort(
      (a, b) => area(b[0]!) ** 2 - area(a[0]!) ** 2,
    );
    // a part that is cut by the edge of the map would seem to go round the whole Earth
    const spots = parts
      .filter(([r]) => Math.max(...r!.filter((_, i) => i % 2 === 0)) < 179.9)
      .slice(0, 6)
      .map((p) => seat(p[0]!));
    const worth = spots.map(([x, y]) =>
      whose(now, x, y) ? 1 + then.filter((n) => whose(n, x, y)).length : 0,
    );
    const top = Math.max(...worth);
    const [x, y] = spots[worth.indexOf(top)]!;
    const at = top ? ([Math.round(x * 100) / 100, Math.round(y * 100) / 100] as const) : undefined;
    seats.set(name, at);
    return at;
  };

  const found = new Map<string, Ring[]>();
  const count = { all: 0, own: 0, near: 0, nobody: 0 };
  const nobody = new Map<string, number>();
  const lost: string[] = [];
  for (const ring of islands()) {
    const size = area(ring) * KM2;
    if (size < LEAST || size > MOST) continue;
    count.all++;
    const n = ring.length / 2;
    const spots = Array.from(
      { length: Math.min(n, 16) },
      (_, i, { length } = { length: Math.min(n, 16) }) => {
        const k = Math.floor((i * n) / length) * 2;
        return [ring[k]!, ring[k + 1]!] as const;
      },
    );
    const [x, y] = seat(ring);
    // what has an outline on the maps of the nations is known
    if (spots.filter(([u, v]) => whose(now, u, v)).length > spots.length * 0.3 || whose(now, x, y)) {
      count.own++;
      continue;
    }
    const votes = new Map<string, number>();
    for (const [u, v] of [[x, y] as const, ...spots]) {
      const c = countryAt(u, v);
      if (c) votes.set(c, (votes.get(c) ?? 0) + 1);
    }
    const [name] = [...votes].sort((a, b) => b[1] - a[1])[0] ?? [];
    const at = name && seatOf(OF[name] ?? name);
    if (!at) {
      count.nobody++;
      nobody.set(name ?? '?', (nobody.get(name ?? '?') ?? 0) + size);
      if (!name && size > 40) lost.push(`${size.toFixed(0)} km2 at ${x.toFixed(2)},${y.toFixed(2)}`);
      continue;
    }
    // near enough to the right nation it is painted without this
    const side =
      now[
        ashore(
          now.map((s) => s.rings),
          water,
          x,
          y,
          ISLANDS,
        )
      ]?.polity;
    if (side && side === whose(now, ...at)) {
      count.near++;
      continue;
    }
    const own = OF[name] ?? name;
    found.set(own, [...(found.get(own) ?? []), ring]);
  }

  const list = [...found]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, rings]) => ({
      name,
      at: seatOf(name)!,
      islands: rings
        .sort((a, b) => area(b) - area(a))
        .map((ring) => {
          const [, wide] = widened(plain(ring), OVER);
          // no part of it goes on over the edge of the map
          const over = (v: number): number => (Math.abs(v - ring[0]!) > 180 ? Math.sign(ring[0]!) * 180 : v);
          return stepsOf(wide.map((v, i) => (i % 2 ? v : over(v))));
        }),
    }));
  const tips = TIPS.map(({ ring, ...tip }) => ({ ...tip, islands: [stepsOf(ring)] }));
  const head = {
    format: 'islands@1',
    sources: ['natural-earth', 'gshhg'],
    step: STEP,
    since: SINCE,
  };
  const body = [...tips, ...list].map((c) => JSON.stringify(c)).join(',\n');
  const text = `${JSON.stringify(head).slice(0, -1)},"countries":[\n${body}\n]}\n`;
  writeFileSync(new URL(`${BORDERS}islands.json`, DATA), text);
  console.log(
    count,
    `${list.length} countries, ${list.reduce((n, c) => n + c.islands.length, 0)} islands, ${text.length} letters`,
  );
  for (const c of list) console.log(c.name, c.at.join(), whose(now, ...c.at), c.islands.length);
  console.log(
    'nobody:',
    [...nobody]
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${k} ${v.toFixed(0)}`)
      .join(', '),
  );
  if (lost.length) console.log('not on the other map:', lost.join('; '));
}

const [path] = process.argv.slice(2);
if (!path) throw new Error('say where countries-10m.json is');
main(path);
