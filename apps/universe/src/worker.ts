import { type Ages, type CoastMap, type CoastSquare, dated, greyOf, heightsOf, riversOf } from '@hkp/nature';
import islandsUrl from '../../../packages/assets/src/history/data/islands.json?url';
import { coastOf, markOf } from './coasts.ts';
import { lakeNames, shoreIn, shoreMap } from './ground/tables.ts';
import {
  ashore,
  bordersOf,
  hems,
  ISLANDS,
  outToSea,
  REACH,
  reachOf,
  rounded,
  roundOf,
  shared,
  type Use,
  Water,
  wetSide,
} from './hems.ts';
import { type Held, has, type Isles, islesOf, isletsOf } from './isles.ts';
import { type Relief, reliefOf, streamsOf } from './relief.ts';
import { type Coast, loose, type Piece, seams } from './seams.ts';
import { FINE, landOf, type Shore, shoreOf } from './seas.ts';
import {
  area,
  Cutter,
  closed,
  grouped,
  inside,
  type Lines,
  type Mesh,
  plainer,
  type Runs,
  runsOf,
  seat,
  steps,
  strokes,
  type Tag,
  widened,
} from './shapes.ts';
import { type Plate, swung, type Turn, turnAt } from './turns.ts';
/** A piece of land, from when until when it was above the sea, in years before 2026. */
export interface Crust {
  readonly plate: number;
  readonly from: number;
  readonly to: number;
  readonly ring: number[];
}

interface Shape {
  readonly kind: string;
  readonly plate: number;
  readonly from: number;
  readonly to: number;
  readonly ring: readonly number[];
  readonly hole?: true;
}
/** Their edges are followed to about 30 kilometres, so the pieces of crust go on so many degrees under those next to them. */
const UNDER = 0.35;
/** The sides of a piece are cut into steps no longer than this, in degrees, and its shore bends at each of them. */
const BENDS = 0.9;
interface Span {
  readonly polity: string;
  readonly from: number;
  readonly to: number;
  readonly rings: readonly (readonly number[])[];
}
export interface Label {
  readonly id: number;
  readonly from: number;
  readonly to: number;
  readonly lon: number;
  readonly lat: number;
  /** Room for a name, in degrees. */
  readonly wide: number;
  /** In square degrees at the equator. */
  readonly area: number;
}
export type Ask =
  | { readonly want: 'plates' | 'today' | 'ways' | 'ages'; readonly url: string; readonly ids?: undefined }
  | {
      readonly want: 'shore';
      readonly url: string;
      readonly today: string;
      readonly n: number;
      readonly ids?: undefined;
    }
  | {
      readonly want: 'coast';
      readonly url: string;
      readonly square: Square;
      readonly ids?: undefined;
    }
  | {
      readonly want: 'relief' | 'rivers';
      readonly url: string;
      readonly more: readonly string[];
      readonly ids?: undefined;
    }
  | {
      readonly want: 'borders';
      readonly url: string;
      readonly today: string;
      readonly ids: readonly string[];
    }
  | {
      readonly want: 'who';
      readonly url: string;
      readonly lon: number;
      readonly lat: number;
      readonly year: number;
    };
/** A square of the fine coasts, and how finely it is to be drawn. */
export interface Square {
  readonly row: number;
  readonly column: number;
  readonly grade: number;
}
export interface Answer {
  readonly want: Ask['want'];
  readonly url: string;
  readonly square?: Square;
  readonly mesh?: Mesh;
  /** For borders, the parts of the mesh by their dates. */
  readonly runs?: Runs;
  readonly over?: Mesh;
  readonly lines?: Lines;
  /** For plates, all that each of them carries, with what lay under a shallow sea, and the edges of that. */
  readonly whole?: Mesh;
  readonly loose?: Mesh;
  readonly rims?: Lines;
  readonly labels?: readonly Label[];
  /** For plates: the moments and the turns of each. For ways: a value for each region at each date. */
  readonly plates?: readonly { at: readonly number[]; turn: readonly (readonly number[])[] }[];
  /** The lands that the plates carry, as they lie today. */
  readonly crust?: readonly Crust[];
  readonly values?: { readonly wide: number; readonly tall: number; readonly data: Uint8Array };
  readonly who?: number;
  readonly relief?: Relief;
  /** The rivers, for each grade in groups from the longest to the shortest. */
  readonly streams?: readonly (readonly Lines[])[];
  /** How long ago each of the older maps is for. */
  readonly dates?: readonly number[];
  readonly shore?: Shore;
}

const kept = new Map<string, Held[]>();
let islands: Promise<Isles[]> | undefined;
/** Whose the islands are that the maps of the nations leave out. Without that they are painted as nobody's. */
const isles = (): Promise<Isles[]> => {
  islands ??= fetch(islandsUrl)
    .then((r) => r.json())
    .then(islesOf, () => []);
  return islands;
};
let ages: Ages;
/** The squares of the fine coasts that were read last, for they are asked for again in other grades. */
const read = new Map<string, Promise<CoastSquare>>();
const READ = 40;
let coasts: Promise<readonly [CoastMap, Awaited<ReturnType<typeof lakeNames>>]> | undefined;
async function coast({ row, column, grade }: Square): Promise<Pick<Answer, 'mesh' | 'lines'>> {
  coasts ??= Promise.all([shoreMap(), lakeNames()]);
  const name = `${row}-${column}`;
  const own = read.get(name) ?? shoreIn(row, column);
  read.delete(name);
  read.set(name, own);
  if (read.size > READ) read.delete(read.keys().next().value!);
  try {
    const [[map, lakes], square, some] = await Promise.all([coasts, own, isles()]);
    const apart = some.flatMap((s) => s.seats);
    return coastOf(dated(square, lakes), map, row, column, grade, apart);
  } catch {
    // the coarser map does until it is asked for again
    read.delete(name);
    coasts = undefined;
    return {};
  }
}

let waters: Promise<Water> | undefined;
/** What is water on the coarser map of today, which is read once. */
const water = (url: string): Promise<Water> => {
  waters ??= fetch(url)
    .then((r) => r.json())
    .then(
      (today) =>
        new Water(
          (today.shapes as Shape[])
            .filter((s) => s.kind === 'coast' || s.kind === 'lake')
            .map((s) => closed(steps(s.ring, today.step))),
        ),
    );
  return waters;
};

async function answer(q: Ask): Promise<Answer> {
  if (q.want === 'who') {
    const all = (kept.get(q.url) ?? []).filter((s) => s.from <= q.year && s.to > q.year);
    let [who, least] = [-1, Number.POSITIVE_INFINITY];
    for (const s of all) {
      const size = s.rings.reduce((a, r) => a + area(r), 0);
      if (size < least && has(s, q.lon, q.lat)) [who, least] = [s.id, size];
    }
    if (who < 0)
      who =
        isletsOf(all, await isles()).find(
          (s) => s.from <= q.year && s.rings.some((r) => inside(r, q.lon, q.lat)),
        )?.id ?? -1;
    if (who < 0 && waters) {
      const near = ashore(
        all.map((s) => s.rings),
        await waters,
        q.lon,
        q.lat,
        reachOf(q.year),
      );
      who = all[near]?.id ?? -1;
    }
    return { want: q.want, url: q.url, who };
  }
  if (q.want === 'relief') {
    const [how, some, greys] = await Promise.all([
      fetch(q.more[0]!).then((r) => r.json()),
      fetch(q.more[1]!).then((r) => r.json()),
      fetch(q.url).then((r) => r.arrayBuffer()),
    ]);
    const { grey } = await greyOf(new Uint8Array(greys));
    return { want: q.want, url: q.url, relief: reliefOf(heightsOf(how, grey, some)) };
  }
  if (q.want === 'shore') {
    const today = q.n ? undefined : await (await fetch(q.today)).json();
    const rings = (): number[][] =>
      (today.shapes as Shape[])
        .filter((s) => s.kind === 'coast')
        .map((s) => closed(steps(s.ring, today.step)));
    return { want: q.want, url: q.url, shore: shoreOf(q.n, ages, () => landOf(rings(), FINE)) };
  }
  if (q.want === 'coast') return { ...q, ...(await coast(q.square)) };
  const data = await (await fetch(q.url)).json();
  if (q.want === 'ages') {
    ages = data;
    return { want: q.want, url: q.url, dates: ages.ages.map((a) => a.ago) };
  }
  if (q.want === 'rivers') return { want: q.want, url: q.url, streams: streamsOf(riversOf(data)) };
  const land = new Cutter();
  const edges: number[] = [];
  if (q.want === 'plates') {
    const crust: Crust[] = [];
    const whole = new Cutter();
    const rims: number[] = [];
    const pieces: Piece[] = [];
    const coasts: Coast[] = [];
    const seat_ = new Map((data.plates as { id: number }[]).map((p, i) => [p.id, i]));
    for (const s of data.shapes as Shape[]) {
      if (!seat_.has(s.plate) || s.hole) continue;
      const ring = steps(s.ring, data.step);
      const [plate, from, to] = [seat_.get(s.plate)!, s.from / 1e6, s.to / 1e6];
      if (s.kind === 'coast') {
        crust.push({ plate, from: s.from, to: s.to, ring: closed(ring) });
        land.add([closed(ring)], [plate, from, to]);
        strokes(ring, [plate, from, to], edges, true);
        coasts.push({ plate, from: s.from, to: s.to, own: ring });
        continue;
      }
      const [own, wider] = widened(ring, UNDER, BENDS);
      // the part of the first number behind the point is half of how far a spot is from the edge of it
      whole.add([closed(own)], [plate + 0.5, from, to]);
      whole.between(own, wider, [plate + 0.5, from, to], [plate, from, to]);
      pieces.push({ plate, from: s.from, to: s.to, own, wider });
    }
    const turned = new Map<number, Turn>();
    seams(pieces, coasts, whole, rims, (p, plate, ago) => {
      const key = ago * 1024 + plate;
      const turn = turned.get(key) ?? turnAt((data.plates as Plate[])[plate]!, ago);
      turned.set(key, turn);
      return swung(p, turn);
    });
    return {
      want: q.want,
      url: q.url,
      mesh: land.mesh(),
      lines: { ends: new Float32Array(edges) },
      whole: whole.mesh(),
      loose: loose(land.mesh(), pieces),
      rims: { ends: new Float32Array(rims) },
      plates: data.plates,
      crust,
    };
  }
  if (q.want === 'today') {
    const over = new Cutter();
    const all = (data.shapes as Shape[]).map((s) => ({ ...s, flat: steps(s.ring, data.step) }));
    const kinds = ['coast', 'lake', 'ice', 'shelf'];
    for (const kind of kinds) {
      const mine = all.filter((s) => s.kind === kind);
      const tag = [kinds.indexOf(kind), 0, 0] as const;
      const marks = kind === 'coast' ? (ring: number[]) => [markOf(area(ring)), 0, 0] as const : () => tag;
      const holes = mine.filter((s) => s.hole);
      for (const s of mine) {
        if (s.hole) continue;
        const own = holes.filter((h) => inside(s.flat, h.flat[0]!, h.flat[1]!)).map((h) => h.flat);
        const ring = closed(s.flat);
        (kind === 'coast' ? land : over).add([ring, ...own], marks(ring));
        if (kind === 'coast' || kind === 'lake') strokes(s.flat, tag, edges, true);
      }
    }
    return {
      want: q.want,
      url: q.url,
      mesh: land.mesh(),
      over: over.mesh(),
      lines: { ends: new Float32Array(edges) },
    };
  }
  let lines = (data.lines as number[][]).map((l) => plainer(steps(l, data.step), 0.025));
  const ring = (r: readonly number[]): number[] => {
    const out: number[] = [];
    for (const l of r) {
      const line = lines[l < 0 ? ~l : l]!;
      const n = line.length / 2;
      for (let i = 0; i < n - 1; i++) {
        const k = l < 0 ? n - 1 - i : i;
        out.push(line[k * 2]!, line[k * 2 + 1]!);
      }
    }
    return out;
  };
  if (q.want === 'ways') {
    const regions = data.regions as Record<string, string & number[][]>[];
    const tall = data.at.length as number;
    const values = new Uint8Array(regions.length * tall * 4);
    regions.forEach((r, i) => {
      for (const g of grouped(r.rings!.map(ring))) land.add(g, [i, 0, 0]);
      for (let k = 0; k < tall; k++)
        values.set(
          [
            Math.max(+r.farming![k]!, +r.shifting![k]! * 0.7),
            +r.herding![k]!,
            +r.foraging![k]!,
            +r.cities![k]!,
          ].map((v) => Math.round(v * 85)),
          (k * regions.length + i) * 4,
        );
    });
    return {
      want: q.want,
      url: q.url,
      mesh: land.mesh(),
      values: { wide: regions.length, tall, data: values },
    };
  }
  if (q.want !== 'borders') throw new Error(q.want);
  const wet = await water(q.today);
  const by = roundOf(Math.max(...data.spans.map((s: Span) => s.to)));
  lines = lines.map((l) => rounded(l, wet, by));
  const number = new Map(q.ids.map((id, i) => [id, i]));
  // what is still there today has no end
  const spans = (data.spans as Span[])
    .map((s) => (s.to >= 2025 ? { ...s, to: 9999 } : s))
    .filter((s) => number.has(s.polity));
  const labels: Label[] = [];
  const held: Held[] = [];
  const starts = new Set(spans.map((s) => `${number.get(s.polity)} ${s.from}`));
  const ends = new Set(spans.map((s) => `${number.get(s.polity)} ${s.to}`));
  const uses = new Map<number, Use[]>();
  /** A state that only changes its shape does so at once, and one that begins or ends comes and goes. */
  const during = ({ id, from, to }: Omit<Held, 'rings'>): Tag => [
    id,
    from + (ends.has(`${id} ${from}`) ? 0 : 0.25),
    to + (starts.has(`${id} ${to}`) || to === 9999 ? 0 : 0.25),
  ];
  for (const { polity, from, to, rings } of spans)
    held.push({ id: number.get(polity)!, from, to, rings: rings.map(ring).filter((r) => r.length >= 6) });
  // what comes later is painted over what comes first, so that no island takes any ground of those round it
  for (const s of isletsOf(held, await isles())) for (const r of s.rings) land.add([r], during(s));
  for (const [i, s] of spans.entries()) {
    const { id, rings } = held[i]!;
    const groups = grouped(rings);
    const [, from, to] = during(held[i]!);
    const [reach, ours] = [reachOf(s.to), shared(s.from, s.to)];
    for (const [outer, ...holes] of groups) {
      // a lake is no hole in a nation, for what is water is known better than from its map
      const g = [outer!, ...holes.filter((h) => !wet.fills(h))];
      land.add(g, [id, from, to]);
      // the part of the first number behind the point is half of how far out it is from the edge, and in our time land that
      // belongs to nobody on the map counts as near
      const end: Tag = [id + (0.5 * (ours ? REACH : reach)) / ISLANDS, from, to];
      for (const { inner, outer } of g.flatMap((r) => hems(r, wet, reach, ours)))
        land.between(inner, outer, [id, from, to], end, true);
    }
    for (const r of s.rings) {
      const own = ring(r);
      if (area(own) < 0 && wet.fills(own)) continue;
      for (const l of r) {
        const [k, back] = [l < 0 ? ~l : l, l < 0];
        if (!uses.has(k)) uses.set(k, []);
        uses.get(k)!.push({ from: s.from, to: s.to, back });
      }
    }
    const main = groups.map((g) => g[0]!).sort((a, b) => area(b) - area(a))[0];
    if (!main) continue;
    const [lon, lat, wide] = seat(main);
    labels.push({ id, from: s.from, to: s.to, lon, lat, wide, area: rings.reduce((a, r) => a + area(r), 0) });
  }
  kept.set(q.url, held);
  // a line is there for as long as anybody has it, and is drawn once. Where it comes to a shore it goes on out over that
  const nameOf = (x: number, y: number): string => `${x.toFixed(3)} ${y.toFixed(3)}`;
  const shores = new Map<string, Set<number>>();
  const tips = new Set<string>();
  lines.forEach((line, k) => {
    const last = line.length - 2;
    const sides = [wetSide(line, wet, 1), wetSide(line, wet, -1)];
    for (const [at, piece] of [
      [0, 0],
      [last, last / 2 - 1],
    ] as const) {
      const name = nameOf(line[at]!, line[at + 1]!);
      tips.add(name);
      if (sides.some((s) => s[piece])) shores.set(name, (shores.get(name) ?? new Set()).add(k));
    }
  });
  for (const [k, list] of uses)
    for (const { line, from, to } of bordersOf(lines[k]!, list, wet)) {
      const open = (x: number, y: number): boolean => {
        const name = nameOf(x, y);
        return !tips.has(name) || [...(shores.get(name) ?? [])].some((m) => m !== k);
      };
      strokes(outToSea(line, wet, open), [0, from, to], edges, false);
    }
  const mesh = land.mesh();
  const lines_ = { ends: new Float32Array(edges) };
  return { want: q.want, url: q.url, mesh, runs: runsOf(mesh), lines: lines_, labels };
}

if (typeof document === 'undefined' && typeof addEventListener === 'function')
  addEventListener('message', async (e: MessageEvent<Ask>) => {
    const a = await answer(e.data);
    const move = [a.mesh, a.over, a.whole, a.loose]
      .flatMap((m) => [m?.points, m?.order])
      .concat(
        [a.lines?.ends, a.rims?.ends, a.shore?.far],
        (a.streams ?? []).flat().map((l) => l.ends),
      )
      .filter((x) => x !== undefined)
      .map((x) => x.buffer as ArrayBuffer);
    postMessage(a, { transfer: move });
  });
