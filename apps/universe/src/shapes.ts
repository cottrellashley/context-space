import { add, cross, dot, times, unit, type Vec } from '@hkp/solid';
import earcut from 'earcut';

/** Outlines cut into triangles that lie on a ball, and lines cut into short straight pieces. Runs beside the page. */
export interface Mesh {
  /** x, y, z on a ball of 1, and then three numbers of its own. */
  readonly points: Float32Array;
  readonly order: Uint32Array;
}
export interface Lines {
  /** Two ends on a ball of 1, and then three numbers of its own. */
  readonly ends: Float32Array;
}
/** Parts of a mesh that lie one after another: the first corner, how many, and from when until when they are there. */
export type Runs = readonly (readonly [first: number, count: number, from: number, to: number])[];
export type Tag = readonly [number, number, number];
type Flat = number[];
const D = Math.PI / 180;
/** A spot on a ball of 1, with the pole at y and east at -z. */
export const onBall = (lon: number, lat: number): Vec => {
  const c = Math.cos(lat * D);
  return [c * Math.cos(lon * D), Math.sin(lat * D), -c * Math.sin(lon * D)];
};
/** How far it is from one point of an outline to another, in degrees of the map. */
export const sideways = (ring: readonly number[], a: number, b: number): number =>
  Math.hypot((ring[a]! - ring[b]!) % 360, ring[a + 1]! - ring[b + 1]!);
/** No side of a triangle is longer than this, in degrees, so that the flat pieces stay close to the ball. */
const MOST = 5;

export class Cutter {
  #points: number[] = [];
  #order: number[] = [];

  /**
   * Rings are flat lists of longitude and latitude in degrees. The first is the edge and the others are holes in it. Points in
   * one line with those beside them are left out, unless `bent` tells of a place for each point where they are not.
   */
  add(
    rings: readonly Flat[],
    tag: Tag,
    bent?: (lon: number, lat: number) => readonly [number, number],
  ): void {
    const flat: number[] = [];
    const holes: number[] = [];
    rings.forEach((r, i) => {
      if (i) holes.push(flat.length / 2);
      for (const v of r) flat.push(v);
    });
    const cut = earcut(bent ? flat.flatMap((v, i) => (i % 2 ? [] : bent(v, flat[i + 1]!))) : flat, holes, 2);
    const seat = new Map<string, number>();
    const start = this.#points.length / 6;
    const put = (lon: number, lat: number): number => {
      this.#points.push(...onBall(lon, lat), ...tag);
      return this.#points.length / 6 - 1;
    };
    for (let i = 0; i < flat.length; i += 2) put(flat[i]!, flat[i + 1]!);
    const middle = (a: number, b: number): number => {
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      let m = seat.get(key);
      if (m === undefined) {
        flat.push((flat[a * 2]! + flat[b * 2]!) / 2, (flat[a * 2 + 1]! + flat[b * 2 + 1]!) / 2);
        m = flat.length / 2 - 1;
        put(flat[m * 2]!, flat[m * 2 + 1]!);
        seat.set(key, m);
      }
      return m;
    };
    const work: number[] = [];
    for (let i = 0; i < cut.length; i += 3) work.push(cut[i]!, cut[i + 1]!, cut[i + 2]!);
    while (work.length) {
      const [c, b, a] = [work.pop()!, work.pop()!, work.pop()!];
      const far = (p: number, q: number): number =>
        Math.hypot(flat[p * 2]! - flat[q * 2]!, flat[p * 2 + 1]! - flat[q * 2 + 1]!);
      const [ab, bc, ca] = [far(a, b), far(b, c), far(c, a)];
      const most = Math.max(ab, bc, ca);
      if (most <= MOST) this.#order.push(start + a, start + b, start + c);
      else if (most === ab) work.push(a, middle(a, b), c, middle(a, b), b, c);
      else if (most === bc) work.push(b, middle(b, c), a, middle(b, c), c, a);
      else work.push(c, middle(c, a), b, middle(c, a), a, b);
    }
  }
  /** What lies between two outlines with as many points, each with numbers of its own, or between two lines if they are open. */
  between(a: Flat, b: Flat, own: Tag, other: Tag, open = false): void {
    const n = a.length / 2;
    let last: number | undefined;
    for (let i = 0; i <= n - (open ? 1 : 0); i++) {
      const [k, before] = [(i % n) * 2, ((i || n) - 1) * 2];
      const far = i ? sideways(a, before, k) : 0;
      // a long side is cut, so that it lies on the ball
      const parts = Math.max(1, Math.ceil(far / MOST));
      for (let j = 1; j <= parts; j++) {
        const start = this.#points.length / 6;
        for (const [r, tag] of [
          [a, own],
          [b, other],
        ] as const) {
          const [p, q] = [onBall(r[before]!, r[before + 1]!), onBall(r[k]!, r[k + 1]!)];
          this.#points.push(...unit(add(times(p, 1 - j / parts), q, j / parts)), ...tag);
        }
        if (last !== undefined) this.#order.push(last, last + 1, start, last + 1, start + 1, start);
        last = start;
      }
    }
  }
  /** A band along a line whose corners are told twice, each time with numbers of their own. */
  band(line: readonly Vec[], own: readonly Tag[], other: readonly Tag[]): void {
    line.forEach((p, i) => {
      const at = this.#points.length / 6;
      this.#points.push(...p, ...own[i]!, ...p, ...other[i]!);
      if (i) this.#order.push(at - 2, at - 1, at, at - 1, at + 1, at);
    });
  }
  mesh(): Mesh {
    return { points: new Float32Array(this.#points), order: new Uint32Array(this.#order) };
  }
}

/** The parts of a mesh by their dates, so that only what is there at one of them has to be drawn. */
export function runsOf({ points, order }: Mesh): Runs {
  const out: [number, number, number, number][] = [];
  let last: [number, number, number, number] | undefined;
  for (let i = 0; i < order.length; i += 3) {
    const p = order[i]! * 6;
    const [from, to] = [points[p + 4]!, points[p + 5]!];
    if (last && last[2] === from && last[3] === to) last[1] += 3;
    else {
      last = [i, 3, from, to];
      out.push(last);
    }
  }
  return out;
}
/** Fewer corners than this are drawn along, because beginning anew costs more. */
const NEAR = 300;
/** What has to be drawn from `from` until `to`, in as few pieces as is worth it. */
export function during(runs: Runs, from: number, to: number): [first: number, count: number][] {
  const out: [number, number][] = [];
  for (const [first, count, a, b] of runs) {
    if (a > to || b < from) continue;
    const last = out.at(-1);
    if (last && first - last[0] - last[1] < NEAR) last[1] = first + count - last[0];
    else out.push([first, count]);
  }
  return out;
}

/** The points of a list in which each is told as the step from the one before. */
export function steps(list: readonly number[], step: number): Flat {
  const out: number[] = [];
  let [x, y] = [0, 0];
  for (let i = 0; i < list.length; i += 2) {
    x += list[i]!;
    y += list[i + 1]!;
    out.push(x * step, y * step);
  }
  return out;
}
/** Closes a coast that goes right round a pole over that pole. */
export function closed(ring: Flat): Flat {
  const out = [...ring];
  let turn = 0;
  for (let i = 2; i < out.length; i += 2) {
    const d = Math.round((out[i - 2]! - out[i]!) / 360) * 360;
    out[i] = out[i]! + d;
  }
  turn = out[out.length - 2]! - out[0]!;
  if (Math.abs(turn) > 300) {
    let north = 0;
    for (let i = 1; i < out.length; i += 2) north += out[i]!;
    const pole = north > 0 ? 90 : -90;
    out.push(out[0]! + Math.sign(turn) * 360, out[1]!, out[0]! + Math.sign(turn) * 360, pole, out[0]!, pole);
  }
  return out;
}
/** Something between 0 and 1 that is always the same for the same spot. */
const chance = ([x, y, z]: Vec): number => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/**
 * An outline, and the same so many degrees further out on every side, so that two that lie next to each other overlap. A
 * side is cut into steps no longer than `step`, and the wider outline goes in and out with them: where a neighbour is gone
 * the land ends there, and a shore is never straight.
 */
export function widened(ring: Flat, by: number, step = Infinity): [own: Flat, wider: Flat] {
  const at: Vec[] = [];
  const put = (p: Vec): void => {
    if (!at.length || dot(p, at[at.length - 1]!) < 1 - 1e-12) at.push(p);
  };
  for (let i = 0; i < ring.length; i += 2) {
    const [k, next] = [i, (i + 2) % ring.length];
    const [p, q] = [onBall(ring[k]!, ring[k + 1]!), onBall(ring[next]!, ring[next + 1]!)];
    // the line where a map is cut stays as it is
    const cut = Math.abs(ring[k]!) > 179.9 && Math.abs(ring[k]! - ring[next]!) < 0.01;
    const parts = cut ? 1 : Math.max(1, Math.ceil(Math.acos(Math.min(1, dot(p, q))) / D / step));
    for (let j = 0; j < parts; j++) put(j ? unit(add(times(p, 1 - j / parts), q, j / parts)) : p);
  }
  if (dot(at[0]!, at[at.length - 1]!) > 1 - 1e-12) at.pop();
  // outside is to the right of whoever goes round it anticlockwise
  const side = Math.sign(area(closed(ring))) * by * D;
  const right = (a: Vec, b: Vec, p: Vec): Vec => unit(cross(add(b, a, -1), p));
  const out = at.map((p, i) => {
    const before = right(at[(i || at.length) - 1]!, p, p);
    const n = unit(add(before, right(p, at[(i + 1) % at.length]!, p)));
    const much = step === Infinity ? 1 : 0.4 + 1.2 * chance(p);
    return unit(add(p, n, (much * side) / Math.max(0.5, dot(n, before))));
  });
  const flat = (all: readonly Vec[]): Flat =>
    all.flatMap(([x, y, z]) => [Math.atan2(-z, x) / D, Math.asin(y) / D]);
  return [flat(at), flat(out)];
}
export function strokes(ring: Flat, tag: Tag, out: number[], shut: boolean): void {
  const n = ring.length / 2;
  const at = (i: number): Vec => onBall(ring[(i % n) * 2]!, ring[(i % n) * 2 + 1]!);
  let a = at(0);
  for (let i = 1; i < n + (shut ? 1 : 0); i++) {
    const b = at(i);
    // the seam where a map is cut is no edge of anything
    const [u, v] = [ring[((i - 1) % n) * 2]!, ring[(i % n) * 2]!];
    if (!(Math.abs(u) > 179.9 && Math.abs(u - v) < 0.01)) out.push(...a, ...b, ...tag);
    a = b;
  }
}
export function area(ring: Flat): number {
  let s = 0;
  const n = ring.length;
  for (let i = 0; i < n; i += 2) {
    const [x0, y0, x1, y1] = [ring[i]!, ring[i + 1]!, ring[(i + 2) % n]!, ring[(i + 3) % n]!];
    s += (x1 - x0) * (Math.sin(y0 * D) + Math.sin(y1 * D));
  }
  // square degrees at the equator, and more than nothing for an outer edge
  return -s / 2 / D;
}
export function inside(ring: Flat, lon: number, lat: number): boolean {
  let odd = false;
  for (let i = 0, k = ring.length - 2; i < ring.length; k = i, i += 2) {
    const [x, y, X, Y] = [ring[i]!, ring[i + 1]!, ring[k]!, ring[k + 1]!];
    if (y > lat !== Y > lat && lon < ((X - x) * (lat - y)) / (Y - y) + x) odd = !odd;
  }
  return odd;
}
/** Outer edges, each with the holes that are in it. A hole goes round the other way. */
export function grouped(rings: readonly Flat[]): Flat[][] {
  const outer = rings
    .filter((r) => area(r) >= 0)
    .map((ring) => {
      let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0; i < ring.length; i += 2) {
        [west, east] = [Math.min(west, ring[i]!), Math.max(east, ring[i]!)];
        [south, north] = [Math.min(south, ring[i + 1]!), Math.max(north, ring[i + 1]!)];
      }
      return { all: [ring], size: area(ring), box: [west, south, east, north] as const };
    })
    // a hole is in the smallest of those round it
    .sort((a, b) => a.size - b.size);
  for (const h of rings) {
    if (area(h) >= 0) continue;
    const [x, y] = [h[0]!, h[1]!];
    outer
      .find(
        ({ all, box }) => x >= box[0] && y >= box[1] && x <= box[2] && y <= box[3] && inside(all[0]!, x, y),
      )
      ?.all.push(h);
  }
  return outer.map((o) => o.all);
}
/** Somewhere well inside an outline to write its name, and how much room there is on each side, in degrees. */
export function seat(ring: Flat): [lon: number, lat: number, wide: number] {
  let best: [number, number, number] = [ring[0]!, ring[1]!, 0];
  let [low, high] = [90, -90];
  for (let i = 1; i < ring.length; i += 2) {
    low = Math.min(low, ring[i]!);
    high = Math.max(high, ring[i]!);
  }
  for (let s = 1; s < 10; s++) {
    const lat = low + ((high - low) * s) / 10;
    const cuts: number[] = [];
    for (let i = 0, k = ring.length - 2; i < ring.length; k = i, i += 2) {
      const [x, y, X, Y] = [ring[i]!, ring[i + 1]!, ring[k]!, ring[k + 1]!];
      if (y > lat !== Y > lat) cuts.push(((X - x) * (lat - y)) / (Y - y) + x);
    }
    cuts.sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const room = (cuts[i + 1]! - cuts[i]!) * Math.cos(lat * D);
      // the middle rows are a little better than the ends
      const worth = room * (1 - Math.abs(s - 5) * 0.06);
      if (worth > best[2]) best = [(cuts[i]! + cuts[i + 1]!) / 2, lat, worth];
    }
  }
  return best;
}
/**
 * Fewer points along a line whose ends stay, so that two neighbours who share it go on sharing it. `flat` is how long a
 * degree to the east is against one to the north.
 */
export function plainer(line: Flat, least: number, flat = 1): Flat {
  const n = line.length / 2;
  if (n < 3) return line;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const work = [[0, n - 1]];
  while (work.length) {
    const [a, b] = work.pop() as [number, number];
    const [x, y] = [line[a * 2]!, line[a * 2 + 1]!];
    const [dx, dy] = [(line[b * 2]! - x) * flat, line[b * 2 + 1]! - y];
    const l = Math.hypot(dx, dy);
    let [most, at] = [least, -1];
    for (let i = a + 1; i < b; i++) {
      const [px, py] = [(line[i * 2]! - x) * flat, line[i * 2 + 1]! - y];
      const d = l < 1e-9 ? Math.hypot(px, py) : Math.abs(px * dy - py * dx) / l;
      if (d > most) [most, at] = [d, i];
    }
    if (at > 0) {
      keep[at] = 1;
      work.push([a, at], [at, b]);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(line[i * 2]!, line[i * 2 + 1]!);
  return out;
}
