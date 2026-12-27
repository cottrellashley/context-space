import { type Frame, frameAt, fromLonLat, inFrame, toLonLat, type Vec } from './cells.ts';
import { hills, seedOf } from './chance.ts';
import type { Rivers } from './rules.ts';

/** Numbers for each piece of a river: one end, the way to the other, one over its length squared, and half its width. */
const EACH = 6;
/** The lines are looked up by squares of so many degrees. */
const SQUARE = 5;
/** So far from a river it still matters how far it is, in metres, and on a wide net so many cells. */
const [REACH, CELLS] = [6000, 3];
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

/** One river as points on a ball of radius 1, and the same with fewer points for whoever looks from further off. */
interface Course {
  readonly line: ArrayLike<number>;
  readonly wide: number;
  readonly before: Rivers['lines'][number]['before'];
  readonly forms: Map<number, readonly Vec[]>;
}
const middleOf = (a: number, b: number): number => (a + b) / 2;

/** Every river that is known, ready to be asked for those near a place. */
export class Rivered {
  readonly #radius: number;
  readonly #from: number;
  readonly #courses: readonly Course[];
  readonly #squares = new Map<number, number[]>();

  constructor({ lines, from = Number.NEGATIVE_INFINITY }: Rivers, radius: number) {
    [this.#radius, this.#from] = [radius, from];
    this.#courses = lines.map(({ line, wide, before }) => ({ line, wide, before, forms: new Map() }));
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
  #form(course: Course, off: number): readonly Vec[] {
    let form = course.forms.get(off);
    if (form) return form;
    if (off) form = plainer(this.#form(course, 0), off / this.#radius);
    else {
      const { line } = course;
      form = Array.from({ length: line.length / 2 }, (_, i) => fromLonLat([line[i * 2]!, line[i * 2 + 1]!]));
    }
    course.forms.set(off, form);
    return form;
  }

  /** The rivers near a round piece of ground at a date, for a net with such cells. */
  near(middle: Vec, round: number, cell: number, year: number): River | undefined {
    // from further off no river can be told from the land
    if (year < this.#from || cell > 4e4) return undefined;
    const reach = Math.max(REACH, CELLS * cell);
    const [lon, lat] = toLonLat(middle);
    const off = ((round + reach) / this.#radius) * (180 / Math.PI);
    const flat = Math.cos((Math.min(89, Math.abs(lat) + off) * Math.PI) / 180);
    const some = new Set<number>();
    for (let y = Math.floor((lat - off) / SQUARE); y <= Math.floor((lat + off) / SQUARE); y++) {
      const wide = Math.min(180, off / flat);
      for (let x = Math.floor((lon - wide) / SQUARE); x <= Math.floor((lon + wide) / SQUARE); x++)
        for (const n of this.#squares.get(this.#square(x, y)) ?? []) some.add(n);
    }
    const frame = frameAt(middle);
    const plain = cell < 500 ? 0 : 4 ** Math.floor(Math.log2(cell / 4) / 2);
    const pieces: number[] = [];
    for (const n of some) {
      const course = this.#courses[n]!;
      const { before } = course;
      const wide = before && year < before.until ? before.wide : course.wide;
      // on a wide net only the wide ones are there, or there would be nothing but rivers
      if (wide < cell * 0.02) continue;
      const form = this.#form(course, plain);
      let last: readonly number[] | undefined;
      for (const p of form) {
        const next = inFrame(frame, p, this.#radius);
        if (last && next[2] > -this.#radius && last[2]! > -this.#radius) {
          const [ax, ay] = [last[0]!, last[1]!];
          const [dx, dy] = [next[0] - ax, next[1] - ay];
          const long = dx * dx + dy * dy;
          const far = Math.hypot(middleOf(ax, next[0]), middleOf(ay, next[1])) - Math.sqrt(long) / 2;
          if (long > 0 && far < round + reach + wide / 2) pieces.push(ax, ay, dx, dy, 1 / long, wide / 2);
        }
        last = next;
      }
    }
    return pieces.length
      ? new River(Float64Array.from(pieces), frame, this.#radius, round, reach, cell)
      : undefined;
  }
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
  /** How far the last spot is from the middle of the river whose bank is nearest, and half the width of that, in metres. */
  aside = Number.POSITIVE_INFINITY;
  half = 0;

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
      const [ax, ay, dx, dy, , half] = pieces.subarray(k, k + EACH) as unknown as number[];
      const room = reach + half! + WINDS;
      const from = (a: number, d: number): number =>
        Math.max(0, Math.floor((Math.min(a, a + d) - room + round) / wide));
      const to = (a: number, d: number): number =>
        Math.min(many - 1, Math.floor((Math.max(a, a + d) + room + round) / wide));
      for (let y = from(ay!, dy!); y <= to(ay!, dy!); y++)
        for (let x = from(ax!, dx!); x <= to(ax!, dx!); x++) boxes[y * many + x]!.push(k);
    }
    this.#boxes = boxes;
  }

  look(p: Vec): void {
    if (p === this.#spot) return;
    this.#spot = p;
    const [x, y] = inFrame(this.#frame, p, this.#radius);
    this.#from(x, y);
    // close by, the water winds a little between the points of its line
    if (!this.#winds || Math.abs(this.aside) - this.half > WINDS * 5) return;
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
    let [best, aside, half, most] = [this.#reach, Number.POSITIVE_INFINITY, 0, 0];
    for (const k of this.#boxes[box(y) * many + box(x)]!) {
      const dx = o[k + 2]!;
      const dy = o[k + 3]!;
      const px = x - o[k]!;
      const py = y - o[k + 1]!;
      const u = Math.min(1, Math.max(0, (px * dx + py * dy) * o[k + 4]!));
      const far = Math.sqrt((px - dx * u) ** 2 + (py - dy * u) ** 2);
      const bank = far - o[k + 5]!;
      if (bank > best + 1e-3) continue;
      // at a bend two pieces are as near, and the one that the spot lies more to the side of says on which side that is
      const side = (dx * py - dy * px) * Math.sqrt(o[k + 4]!);
      if (bank > best - 1e-3 && Math.abs(side) <= most) continue;
      best = Math.min(best, bank);
      most = Math.abs(side);
      aside = side < 0 ? -far : far;
      half = o[k + 5]!;
    }
    [this.aside, this.half] = [aside, half];
  }
}

/** The same line with fewer points, none of them further from where it ran than `off`. */
function plainer(line: readonly Vec[], off: number): readonly Vec[] {
  const keep = new Uint8Array(line.length);
  keep[0] = 1;
  keep[line.length - 1] = 1;
  const open: [number, number][] = [[0, line.length - 1]];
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
  return line.filter((_, n) => keep[n]);
}
