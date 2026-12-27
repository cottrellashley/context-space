import { landOf } from './seas.ts';
import { inside } from './shapes.ts';

/**
 * Where a nation ends at a shore. The maps of the nations have a shore of their own, which lies some kilometres from the true
 * one. So their colours go on a little way out over it, and are painted only where there is land, and no border is drawn there.
 */
type Flat = number[];
const D = Math.PI / 180;
/** How wide the cells are in which it is told what is land, in degrees. */
const CELL = 0.1;
/** So far beyond its own shore a nation goes on, in degrees. Nine of ten points of those lie closer to the true shore. */
export const REACH = 0.17;
/** In our time it has the islands off its shore as well that are no farther than this and that the maps leave out. */
export const ISLANDS = 0.36;
const OURS = 1900;
/** How far a nation goes on that was there until that year. */
export const reachOf = (to: number): number => (to > OURS ? ISLANDS : REACH);
/**
 * Whether all land but the Antarctic belonged to someone then, so that where a nation ends and no other begins there is water.
 * What is there today is of that time as well, however long it has been so.
 */
export const shared = (from: number, to: number): boolean => from >= 1950 || to > 2000;
/** An edge is a shore if there is water so far out from it, in degrees. */
const OUT = [0.1, 0.2, 0.3];
/** Water that is farther than this from a spot is of no matter to it, and so many ways are looked. */
const [ROUND, WAYS] = [0.24, 24];
/** What is shorter than so many degrees is no shore of its own, and no border either. */
const SHORT = 0.12;
/** An outline is looked into at so many times as many spots. */
const LOOKS = 12;

/** What is water today, as far as the coarser map tells it. */
export class Water {
  readonly #land: Uint8Array;
  readonly #wide = Math.round(360 / CELL);
  /** The rings are the outlines of lands and of lakes in them, in degrees. */
  constructor(rings: readonly (readonly number[])[]) {
    this.#land = landOf(rings, CELL);
  }
  at(lon: number, lat: number): boolean {
    const y = Math.floor((90 - lat) / CELL);
    if (y < 0 || y >= 180 / CELL) return false;
    const x = Math.floor((lon + 180) / CELL) % this.#wide;
    return !this.#land[y * this.#wide + (x < 0 ? x + this.#wide : x)];
  }
  /** Which way the water lies from a spot near a shore: a step of one degree, to the east and to the north. */
  way(lon: number, lat: number): readonly [number, number] | undefined {
    const flat = Math.max(0.05, Math.cos(lat * D));
    let [x, y] = [0, 0];
    for (let i = 0; i < WAYS; i++) {
      const [east, north] = [Math.cos((i / WAYS) * 2 * Math.PI), Math.sin((i / WAYS) * 2 * Math.PI)];
      for (const k of [ROUND / 2, ROUND])
        if (this.at(lon + (east * k) / flat, lat + north * k)) [x, y] = [x + east, y + north];
    }
    const long = Math.hypot(x, y);
    // on a narrow neck there is water on both sides
    return long > 1.5 ? [x / long, y / long] : undefined;
  }
  /** Whether most of what an outline goes round is water, so that it is the shore of a lake. */
  fills(ring: Flat): boolean {
    let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < ring.length; i += 2) {
      [west, east] = [Math.min(west, ring[i]!), Math.max(east, ring[i]!)];
      [south, north] = [Math.min(south, ring[i + 1]!), Math.max(north, ring[i + 1]!)];
    }
    let [wet, all] = [0, 0];
    for (let i = 0; i < LOOKS; i++)
      for (let k = 0; k < LOOKS; k++) {
        const [x, y] = [
          west + ((east - west) * (i + 0.5)) / LOOKS,
          south + ((north - south) * (k + 0.5)) / LOOKS,
        ];
        if (!inside(ring, x, y)) continue;
        all++;
        if (this.at(x, y)) wet++;
      }
    return wet * 2 > all;
  }
  /** Whether what lies on one side of a straight piece of an edge is water. The right side is 1, and the left one is -1. */
  beside(x0: number, y0: number, x1: number, y1: number, side: 1 | -1): boolean {
    const flat = Math.max(0.05, Math.cos(((y0 + y1) / 2) * D));
    const [dx, dy] = [(x1 - x0) * flat, y1 - y0];
    const long = Math.hypot(dx, dy) || 1;
    const [nx, ny] = [((dy / long) * side) / flat, (-dx / long) * side];
    const parts = Math.min(9, 2 * Math.floor(long / 0.3) + 1);
    let wet = 0;
    for (let i = 0; i < parts; i++) {
      const u = (i + 0.5) / parts;
      const [x, y] = [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u];
      if (OUT.some((k) => this.at(x + nx * k, y + ny * k))) wet++;
    }
    return wet * 2 > parts;
  }
}

/** Runs of pieces that are alike, one after another: the first and the last. In a closed line they go on over its end. */
function runs(all: readonly boolean[], shut: boolean): [first: number, last: number, is: boolean][] {
  const n = all.length;
  let begin = 0;
  if (shut) {
    begin = all.findIndex((v, i) => v !== all[(i || n) - 1]);
    if (begin < 0) return [[0, n - 1, all[0]!]];
  }
  const out: [number, number, boolean][] = [];
  for (let i = begin; i < begin + n; i++) {
    const last = out.at(-1);
    if (last && last[2] === all[i % n]) last[1] = i;
    else out.push([i, i, all[i % n]!]);
  }
  return out;
}
const long = (line: Flat, i: number, n: number): number => {
  const [a, b] = [(i % n) * 2, ((i + 1) % n) * 2];
  return Math.hypot((line[b]! - line[a]!) * Math.cos(line[a + 1]! * D), line[b + 1]! - line[a + 1]!);
};
/** The same, but what is too short to be told apart is as what lies beside it. */
function settled(line: Flat, all: boolean[], shut: boolean): boolean[] {
  const n = line.length / 2;
  const out = [...all];
  for (const [first, last] of runs(all, shut)) {
    let far = 0;
    for (let i = first; i <= last; i++) far += long(line, i, n);
    const [before, after] = [first - 1, last + 1];
    const open = !shut && (before < 0 || after >= all.length);
    if (far < SHORT && !open && last - first < all.length - 1)
      for (let i = first; i <= last; i++) out[i % all.length] = !all[i % all.length];
  }
  return out;
}

/** Which pieces of a line have water on one of their sides. */
export function wetSide(line: Flat, water: Water, side: 1 | -1, shut = false): boolean[] {
  const n = line.length / 2;
  const all = Array.from({ length: shut ? n : n - 1 }, (_, i) => {
    const k = (i + 1) % n;
    return water.beside(line[i * 2]!, line[i * 2 + 1]!, line[k * 2]!, line[k * 2 + 1]!, side);
  });
  return settled(line, all, shut);
}

export interface Hem {
  readonly inner: Flat;
  readonly outer: Flat;
}
/** Where an outline is a shore, and the same so far out that the true shore lies between the two. What is outside is on its right. */
export function hems(ring: Flat, water: Water, reach = REACH, all = false): Hem[] {
  const n = ring.length / 2;
  if (n < 3) return [];
  const wet = all ? Array.from({ length: n }, () => true) : wetSide(ring, water, 1, true);
  const right = (i: number): readonly [number, number] => {
    const [a, b] = [(((i % n) + n) % n) * 2, ((((i + 1) % n) + n) % n) * 2];
    const [dx, dy] = [(ring[b]! - ring[a]!) * Math.cos(ring[a + 1]! * D), ring[b + 1]! - ring[a + 1]!];
    const l = Math.hypot(dx, dy) || 1;
    return [dy / l, -dx / l];
  };
  return runs(wet, true)
    .filter(([, , is]) => is)
    .map(([first, last]) => {
      const whole = last - first === n - 1;
      const [inner, outer]: [Flat, Flat] = [[], []];
      for (let i = first; i <= last + 1; i++) {
        const k = (i % n) * 2;
        const [x, y] = [ring[k]!, ring[k + 1]!];
        const [[a, b], [c, d]] = [right(i - 1), right(i)];
        const l = Math.hypot(a + c, b + d) || 1;
        let [e, f] = [(a + c) / l, (b + d) / l];
        let far = reach / Math.max(0.5, e * c + f * d);
        // where a border comes to the shore, those on both sides of it go on the same way
        if (!whole && (i === first || i === last + 1)) {
          far = reach;
          [e, f] = water.way(x, y) ?? (i === first ? [c, d] : [a, b]);
        }
        inner.push(x, y);
        outer.push(x + (e * far) / Math.max(0.05, Math.cos(y * D)), y + f * far);
      }
      return { inner, outer };
    });
}

/** Who has a line, from when until when, and whether they go along it backwards. */
export interface Use {
  readonly from: number;
  readonly to: number;
  readonly back: boolean;
}
export interface Border {
  readonly line: Flat;
  readonly from: number;
  readonly to: number;
}
/** What is to be drawn of a line that is an edge of nations: nothing where it is the shore of the only one that has it. */
export function bordersOf(line: Flat, uses: readonly Use[], water: Water): Border[] {
  const times = [...new Set(uses.flatMap(({ from, to }) => [from, to]))].sort((a, b) => a - b);
  // who has it on the one side and who on the other: 0 for nobody, 1 and 2 for one side only, and 3 for both
  const spells: { from: number; to: number; sides: number }[] = [];
  times.slice(1).forEach((to, i) => {
    const from = times[i]!;
    const sides = uses.reduce((s, u) => (u.from <= from && u.to >= to ? s | (u.back ? 2 : 1) : s), 0);
    const last = spells.at(-1);
    if (last && last.sides === sides) last.to = to;
    else spells.push({ from, to, sides });
  });
  const dry = new Map<number, Flat[]>();
  const partsOf = (sides: number): Flat[] => {
    if (sides === 3) return [line];
    let parts = dry.get(sides);
    if (!parts) {
      const wet = wetSide(line, water, sides === 1 ? 1 : -1);
      parts = runs(wet, false)
        .filter(([, , is]) => !is)
        .map(([first, last]) => line.slice(first * 2, last * 2 + 4));
      dry.set(sides, parts);
    }
    return parts;
  };
  return spells.flatMap(({ from, to, sides }) =>
    sides === 3 || (sides && !shared(from, to))
      ? partsOf(sides).map((part) => ({ line: part, from, to }))
      : [],
  );
}
/** So far a line goes on over water once it is there, because the coarse map does not have the shore quite where it is. */
const [WET, STRIDE] = [0.06, 0.01];
/** The same line, but where it comes to a shore it goes on out to sea. It does not come to land again behind a strait. */
export function outToSea(line: Flat, water: Water, open: (lon: number, lat: number) => boolean): Flat {
  const out = [...line];
  const n = line.length;
  for (const [x, y, at] of [
    [line[0]!, line[1]!, 0],
    [line[n - 2]!, line[n - 1]!, 1],
  ] as const) {
    const way = open(x, y) ? water.way(x, y) : undefined;
    if (!way) continue;
    const flat = Math.max(0.05, Math.cos(y * D));
    const on = (far: number): readonly [number, number] => [x + (way[0] * far) / flat, y + way[1] * far];
    let far = 0;
    while (far < ROUND && !water.at(...on(far))) far += STRIDE;
    if (far >= ROUND) continue;
    const shore = far;
    while (far < shore + WET && water.at(...on(far + STRIDE))) far += STRIDE;
    const [u, v] = on(far);
    if (at) out.push(u, v);
    else out.unshift(u, v);
  }
  return out;
}

/** From how near its corners a line is made round, in degrees, for a map that ends in that year. */
export const roundOf = (to: number): number => (to <= 1500 ? 0.25 : to <= 1800 ? 0.12 : 0);
/** A turn is made round if it is sharper than this, and by so many points. */
const [TURN, ARC] = [Math.cos(0.35), 4];
/**
 * A border of long ago with its corners made round. Nobody knows such a border by the kilometre, so the maps have it in a few
 * straight pieces, and a small state would look like a box. Its ends stay where they are, for other lines begin there, and so does
 * what lies in the sea.
 */
export function rounded(line: Flat, water: Water, by: number): Flat {
  const n = line.length / 2;
  if (!by || n < 3) return line;
  const at = (i: number): readonly [number, number] => [line[i * 2]!, line[i * 2 + 1]!];
  // a line that comes back to its beginning has a corner there like any other
  const shut = line[0] === line[n * 2 - 2] && line[1] === line[n * 2 - 1];
  const out: Flat = [];
  for (let i = 0; i < n; i++) {
    const [x, y] = at(i);
    const end = !i || i === n - 1;
    if ((end && !shut) || water.at(x, y)) {
      out.push(x, y);
      continue;
    }
    const [a, b] = [at(i ? i - 1 : n - 2), at(i < n - 1 ? i + 1 : 1)];
    const flat = Math.max(0.05, Math.cos(y * D));
    const [ax, ay, bx, by_] = [(a[0] - x) * flat, a[1] - y, (b[0] - x) * flat, b[1] - y];
    const [la, lb] = [Math.hypot(ax, ay) || 1, Math.hypot(bx, by_) || 1];
    if (-(ax * bx + ay * by_) / (la * lb) > TURN) {
      out.push(x, y);
      continue;
    }
    const [ka, kb] = [Math.min(0.5, by / la), Math.min(0.5, by / lb)];
    // the first point of a closed line has only the second half of its bend, and the last one has the first
    const [from, to] = [i ? 0 : ARC / 2, i < n - 1 ? ARC : ARC / 2];
    for (let k = from; k <= to; k++) {
      const u = k / ARC;
      const [p, q] = [(1 - u) ** 2 * ka, u ** 2 * kb];
      const [e, f] = [x + (a[0] - x) * p + (b[0] - x) * q, y + ay * p + by_ * q];
      // on a short piece one bend begins where the last one ended
      if (Math.abs(e - out.at(-2)!) + Math.abs(f - out.at(-1)!) < 1e-9) continue;
      out.push(e, f);
    }
  }
  return out;
}

/** Whose a spot is that lies outside of all outlines but near the shore of one: the nearest of them, by its place in the list. */
export function ashore(
  all: readonly (readonly Flat[])[],
  water: Water,
  lon: number,
  lat: number,
  reach = REACH,
): number {
  const flat = Math.max(0.05, Math.cos(lat * D));
  let [best, who] = [reach, -1];
  all.forEach((rings, k) => {
    for (const ring of rings)
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const [ax, ay] = [(ring[j]! - lon) * flat, ring[j + 1]! - lat];
        const [bx, by] = [(ring[i]! - lon) * flat, ring[i + 1]! - lat];
        if (
          Math.min(ax, bx) > best ||
          Math.max(ax, bx) < -best ||
          Math.min(ay, by) > best ||
          Math.max(ay, by) < -best
        )
          continue;
        const [dx, dy] = [bx - ax, by - ay];
        const u = Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1)));
        const far = Math.hypot(ax + dx * u, ay + dy * u);
        if (far < best && water.beside(ring[j]!, ring[j + 1]!, ring[i]!, ring[i + 1]!, 1))
          [best, who] = [far, k];
      }
  });
  return who;
}
