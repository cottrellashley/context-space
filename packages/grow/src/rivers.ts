import { type Frame, frameAt, fromLonLat, inFrame, outOf, toLonLat, type Vec } from './cells.ts';
import { hills, seedOf } from './chance.ts';
import type { Rivers } from './rules.ts';

/**
 * Numbers for each piece of a river: one end, the way to the other, one over its length squared, half its width on this net at
 * the one end and how much more that is at the other, how wide the whole river usually is, and its side.
 */
const EACH = 9;
/** The lines are looked up by squares of so many degrees. */
const SQUARE = 5;
/** So far from a river it still matters how far it is, in metres, and on a wide net so many cells. */
export const REACH = 10_000;
const CELLS = 3;
/**
 * From far off a map has only the great rivers. One comes in as it gets from the first to the second of these shares of a cell
 * of the net, if it is longer than so many cells. It is then as wide as its line, which is this share of a cell on each side.
 */
const [FAINT, PLAIN, SHORT, LINE] = [0.005, 0.012, 2.5, 0.06];
/** There are at most so many boxes along each side of a piece of ground, and each knows which pieces of river are near it. */
const BOXES = 16;
/**
 * A river was drawn with a point about every kilometre. Between them it winds, by up to so many metres, with the longest bends
 * so far apart, and so many finer ones on those.
 */
const [WINDS, BEND, FINER] = [70, 900, 4];
const [ACROSS, ALONG] = [seedOf('river across'), seedOf('river along')];
/** Where the net is wider than this, nobody can tell. */
const TOLD = 400;

type Line = Rivers['lines'][number];
/** A river as points on a ball of radius 1, each with the share of the whole way that lies behind it. */
interface Form {
  readonly points: readonly Vec[];
  readonly along: readonly number[];
}
/** One river, and the same with fewer points for whoever looks from further off. */
interface Course extends Line {
  readonly forms: Map<number, Form>;
}
const middleOf = (a: number, b: number): number => (a + b) / 2;
/** How wide it is at a share of its way. */
function wideAt({ wide, ends }: Pick<Line, 'wide' | 'ends'>, along: number): number {
  if (!ends) return wide;
  const u = along * 2;
  return u < 1 ? ends[0] + (wide - ends[0]) * u : wide + (ends[1] - wide) * (u - 1);
}
/** How far the banks half way are from where they would be if the river widened evenly from end to end, in metres. */
const bendOf = ({ wide, ends, before }: Line): number =>
  Math.max(
    ends ? Math.abs(wide - middleOf(...ends)) / 2 : 0,
    before?.ends ? Math.abs(before.wide - middleOf(...before.ends)) / 2 : 0,
  );
const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** Every river that is known, ready to be asked for those near a place. */
export class Rivered {
  readonly #radius: number;
  readonly #from: number;
  readonly #courses: readonly Course[];
  readonly #squares = new Map<number, number[]>();

  constructor({ lines, from = Number.NEGATIVE_INFINITY }: Rivers, radius: number) {
    [this.#radius, this.#from] = [radius, from];
    this.#courses = lines.map((line) => ({ ...line, forms: new Map() }));
    lines.forEach(({ line }, n) => {
      const squares = new Set<number>();
      for (let i = 0; i < line.length; i += 2) {
        const [x, y] = [Math.floor(line[i]! / SQUARE), Math.floor(line[i + 1]! / SQUARE)];
        // so that no piece between two points is missed
        const k = Math.min(line.length - 2, i + 2);
        const [u, v] = [Math.floor(line[k]! / SQUARE), Math.floor(line[k + 1]! / SQUARE)];
        for (const a of [x, u]) for (const b of [y, v]) squares.add(this.#square(a, b));
      }
      for (const s of squares) {
        const own = this.#squares.get(s);
        if (own) own.push(n);
        else this.#squares.set(s, [n]);
      }
    });
  }
  #square(x: number, y: number): number {
    const wide = 360 / SQUARE;
    return y * wide + (((x % wide) + wide) % wide);
  }

  /** The points of a river, with none left out that is further than `off` metres from where the others would have it. */
  #form(course: Course, off: number): Form {
    let form = course.forms.get(off);
    if (form) return form;
    form = off ? plainer(this.#form(course, 0), off / this.#radius, bendOf(course) > off) : formOf(course);
    course.forms.set(off, form);
    return form;
  }

  /** The rivers near a round piece of ground at a date, for a net with such cells. Before they are known there is nothing. */
  near(middle: Vec, round: number, cell: number, year: number): River | undefined {
    this.changes = [];
    if (year < this.#from) return undefined;
    const reach = Math.max(REACH, CELLS * cell);
    const [lon, lat] = toLonLat(middle);
    const off = ((round + reach) / this.#radius) * (180 / Math.PI);
    const flat = Math.cos((Math.min(89, Math.abs(lat) + off) * Math.PI) / 180);
    const some = new Set<number>();
    // from further off no river can be told from the land
    for (
      let y = Math.floor((lat - off) / SQUARE);
      cell < 1.5e5 && y <= Math.floor((lat + off) / SQUARE);
      y++
    ) {
      const wide = Math.min(180, off / flat);
      for (let x = Math.floor((lon - wide) / SQUARE); x <= Math.floor((lon + wide) / SQUARE); x++)
        for (const n of this.#squares.get(this.#square(x, y)) ?? []) some.add(n);
    }
    const frame = frameAt(middle);
    const plain = cell < 500 ? 0 : 4 ** Math.floor(Math.log2(cell / 4) / 2);
    const pieces: number[] = [];
    const changes = new Set<number>();
    for (const n of some) {
      const course = this.#courses[n]!;
      const { before, of, side = 0 } = course;
      const now = before && year < before.until ? before : course;
      if (!now.wide && !before) continue;
      const usual = of?.wide ?? now.wide;
      const strong = cell ? ease((usual / cell - FAINT) / (PLAIN - FAINT)) : 1;
      if (!strong || (of && of.long < cell * SHORT)) continue;
      const { points, along } = this.#form(course, plain);
      let [last, half] = [undefined as readonly number[] | undefined, 0];
      points.forEach((p, i) => {
        const next = inFrame(frame, p, this.#radius);
        const then = Math.max(wideAt(now, along[i]!) / 2, cell * LINE * strong);
        if (last && next[2] > -this.#radius && last[2]! > -this.#radius) {
          const [ax, ay] = [last[0]!, last[1]!];
          const [dx, dy] = [next[0] - ax, next[1] - ay];
          const long = dx * dx + dy * dy;
          const far = Math.hypot(middleOf(ax, next[0]), middleOf(ay, next[1])) - Math.sqrt(long) / 2;
          if (before && far < round + reach + course.wide / 2) changes.add(before.until);
          if (now.wide && long > 0 && far < round + reach + Math.max(half, then))
            pieces.push(ax, ay, dx, dy, 1 / long, half, then - half, usual, side);
        }
        [last, half] = [next, then];
      });
    }
    this.changes = [...changes];
    return new River(Float64Array.from(pieces), frame, this.#radius, round, reach, cell);
  }
  /** The years in which one of the rivers that `near` found last becomes wider or narrower. */
  changes: readonly number[] = [];
}

/** The rivers near one piece of ground. It is asked for one spot after another. */
export class River {
  readonly #pieces: Float64Array;
  readonly #frame: Frame;
  readonly #radius: number;
  readonly #round: number;
  readonly #reach: number;
  readonly #many: number;
  readonly #winds: boolean;
  readonly #boxes: readonly (readonly number[])[];
  #spot: Vec | undefined;
  /**
   * For each of the two sides, how far the last spot is from the middle of the river whose bank is nearest, half the width of
   * that, and how wide it usually is, all in metres.
   */
  readonly aside = new Float64Array(2);
  readonly half = new Float64Array(2);
  readonly usual = new Float64Array(2);
  /** Where that spot in the middle of each of them is, in metres from the middle of the frame. */
  readonly #middle = new Float64Array(4);

  constructor(
    pieces: Float64Array,
    frame: Frame,
    radius: number,
    round: number,
    reach: number,
    cell: number,
  ) {
    [this.#pieces, this.#frame, this.#radius] = [pieces, frame, radius];
    [this.#round, this.#reach, this.#winds] = [round, reach, cell < TOLD];
    const many = Math.min(BOXES, Math.max(1, Math.ceil((round * 2) / reach)));
    this.#many = many;
    const boxes: number[][] = Array.from({ length: many * many }, () => []);
    const wide = Math.max(1, (round * 2) / many);
    for (let k = 0; k < pieces.length; k += EACH) {
      const [ax, ay, dx, dy, , half, more] = pieces.subarray(k, k + EACH) as unknown as number[];
      const room = reach + half! + Math.max(0, more!) + WINDS;
      const from = (a: number, d: number): number =>
        Math.max(0, Math.floor((Math.min(a, a + d) - room + round) / wide));
      const to = (a: number, d: number): number =>
        Math.min(many - 1, Math.floor((Math.max(a, a + d) + room + round) / wide));
      for (let y = from(ay!, dy!); y <= to(ay!, dy!); y++)
        for (let x = from(ax!, dx!); x <= to(ax!, dx!); x++) boxes[y * many + x]!.push(k);
    }
    this.#boxes = boxes;
  }

  /** The spot in the middle of the river on one of the two sides that `aside` was measured from. */
  middle(i: number): Vec {
    return outOf(this.#frame, this.#middle[i * 2]!, this.#middle[i * 2 + 1]!, this.#radius);
  }
  look(p: Vec): void {
    if (p === this.#spot) return;
    this.#spot = p;
    const [x, y] = inFrame(this.#frame, p, this.#radius);
    this.#from(x, y);
    // close by, the water winds a little between the points of its line
    const near = Math.min(...this.aside.map((far, i) => Math.abs(far) - this.half[i]!));
    if (!this.#winds || near > WINDS * 5) return;
    let [u, v] = [0, 0];
    let [s, high] = [this.#radius / BEND, WINDS];
    for (let i = 0; i < FINER; i++) {
      u += high * hills(p[0] * s + i * 3.7, p[1] * s, p[2] * s - i * 1.9, ACROSS + i);
      v += high * hills(p[0] * s, p[1] * s + i * 5.1, p[2] * s + i * 2.3, ALONG + i);
      s *= 2.1;
      high *= 0.45;
    }
    this.#from(x + u, y + v);
  }
  #from(x: number, y: number): void {
    const many = this.#many;
    const box = (a: number): number =>
      Math.min(many - 1, Math.max(0, Math.floor(((a + this.#round) / (this.#round * 2 || 1)) * many)));
    const o = this.#pieces;
    const [best, most] = [
      [this.#reach, this.#reach],
      [0, 0],
    ];
    this.aside.fill(Number.POSITIVE_INFINITY);
    this.half.fill(0);
    this.usual.fill(0);
    for (const k of this.#boxes[box(y) * many + box(x)]!) {
      const i = o[k + 8]!;
      const dx = o[k + 2]!;
      const dy = o[k + 3]!;
      const px = x - o[k]!;
      const py = y - o[k + 1]!;
      const u = Math.min(1, Math.max(0, (px * dx + py * dy) * o[k + 4]!));
      const far = Math.sqrt((px - dx * u) ** 2 + (py - dy * u) ** 2);
      const half = o[k + 5]! + o[k + 6]! * u;
      const bank = far - half;
      if (bank > best[i]! + 1e-3) continue;
      // at a bend two pieces are as near, and the one that the spot lies more to the side of says on which side that is
      const side = (dx * py - dy * px) * Math.sqrt(o[k + 4]!);
      if (bank > best[i]! - 1e-3 && Math.abs(side) <= most[i]!) continue;
      best[i] = Math.min(best[i]!, bank);
      most[i] = Math.abs(side);
      this.aside[i] = side < 0 ? -far : far;
      this.half[i] = half;
      this.usual[i] = o[k + 7]!;
      this.#middle[i * 2] = o[k]! + dx * u;
      this.#middle[i * 2 + 1] = o[k + 1]! + dy * u;
    }
  }
}

function formOf({ line, ends, before }: Line): Form {
  const points = Array.from({ length: line.length / 2 }, (_, i) =>
    fromLonLat([line[i * 2]!, line[i * 2 + 1]!]),
  );
  const far = [0];
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    far.push(far[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  const along = far.map((d) => d / (far.at(-1)! || 1));
  // its width has a bend half way, so there has to be a point
  const k = along.findIndex((u) => u >= 0.5);
  if ((ends || before?.ends) && k > 0 && along[k]! > 0.5) {
    const [a, b] = [points[k - 1]!, points[k]!];
    const u = (0.5 - along[k - 1]!) / (along[k]! - along[k - 1]!);
    points.splice(k, 0, [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]);
    along.splice(k, 0, 0.5);
  }
  return { points, along };
}
/** The same line with fewer points, none of them further from where it ran than `off`, and with the point half way if it bends. */
function plainer({ points: line, along }: Form, off: number, bends: boolean): Form {
  const keep = new Uint8Array(line.length);
  const half = bends ? along.indexOf(0.5) : -1;
  const fixed = [0, ...(half > 0 ? [half] : []), line.length - 1];
  for (const n of fixed) keep[n] = 1;
  const open = fixed.slice(1).map((k, i): [number, number] => [fixed[i]!, k]);
  for (let next = open.pop(); next; next = open.pop()) {
    const [i, k] = next;
    const [a, b] = [line[i]!, line[k]!];
    const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const long = dx * dx + dy * dy + dz * dz || 1;
    let [far, at] = [off * off, -1];
    for (let n = i + 1; n < k; n++) {
      const p = line[n]!;
      const [x, y, z] = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
      const u = Math.min(1, Math.max(0, (x * dx + y * dy + z * dz) / long));
      const d = (x - dx * u) ** 2 + (y - dy * u) ** 2 + (z - dz * u) ** 2;
      if (d > far) [far, at] = [d, n];
    }
    if (at < 0) continue;
    keep[at] = 1;
    open.push([i, at], [at, k]);
  }
  return { points: line.filter((_, n) => keep[n]), along: along.filter((_, n) => keep[n]) };
}
