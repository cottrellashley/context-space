import { EARTH, toLonLat, type Vec } from './cells.ts';
import { hills, seedOf } from './chance.ts';
import type { Shores } from './rules.ts';

/** Numbers for each piece of a line: one end, the way to the other, the way across both, and one over its length squared. */
export const EACH = 10;
/** The map is cut into squares of one degree, and in each of them one spot is known to be land or not. */
const [WIDE, TALL, OFF_X, OFF_Y] = [360, 180, 0.4871, 0.5213];
/** What is further from a shore than this is only far, in metres. */
export const INLAND = 1e5;
/** The longest bend of a shore against how far it may lie from its line, how many finer ones it has, and how much of it each has. */
const [BEND, FINER, LESS] = [6, 7, 0.52];
const [ACROSS, ALONG] = [seedOf('shore across'), seedOf('shore along')];

const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
export const onBall = (lon: number, lat: number): Vec => {
  const [l, p] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180];
  return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
};
/** Writes down the piece from one spot to another. One that is no longer than nothing is left out. */
export function put(pieces: Float64Array, n: number, a: Vec, b: Vec): boolean {
  const way: Vec = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const long = way[0] ** 2 + way[1] ** 2 + way[2] ** 2;
  if (long < 1e-20) return false;
  pieces.set([...a, ...way, ...cross(a, b), 1 / long], n * EACH);
  return true;
}
/** What there is at one end of a short way, if one knows what is at the other: land and lakes change where it is crossed. */
export function crossed(
  pieces: Float64Array,
  of: Int32Array,
  p: Vec,
  q: Vec,
  some: ArrayLike<number>,
  from: number,
  to: number,
  is: number,
): number {
  const [x, y, z] = cross(p, q);
  let out = is;
  for (let i = from; i < to; i++) {
    const n = some[i]!;
    const k = n * EACH;
    const [u, v, w] = [pieces[k + 6]!, pieces[k + 7]!, pieces[k + 8]!];
    if (u * p[0] + v * p[1] + w * p[2] >= 0 === u * q[0] + v * q[1] + w * q[2] >= 0) continue;
    const [a, b, c] = [pieces[k]!, pieces[k + 1]!, pieces[k + 2]!];
    const one = x * a + y * b + z * c;
    const other = one + x * pieces[k + 3]! + y * pieces[k + 4]! + z * pieces[k + 5]!;
    if (one >= 0 !== other >= 0) out ^= of[n]!;
  }
  return out;
}
/** How far a spot is from a piece, on a ball of 1 and squared. */
export function farFrom(pieces: Float64Array, n: number, p: Vec): number {
  const k = n * EACH;
  const [bx, by, bz] = [pieces[k + 3]!, pieces[k + 4]!, pieces[k + 5]!];
  const px = p[0] - pieces[k]!;
  const py = p[1] - pieces[k + 1]!;
  const pz = p[2] - pieces[k + 2]!;
  const u = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) * pieces[k + 9]!));
  const dx = px - bx * u;
  const dy = py - by * u;
  const dz = pz - bz * u;
  // the line is a little way under the ground between its ends, and that does not count
  const up = dx * p[0] + dy * p[1] + dz * p[2];
  return dx * dx + dy * dy + dz * dz - up * up;
}
const squareAt = (lon: number, lat: number): number =>
  Math.min(TALL - 1, Math.max(0, Math.floor(90 - lat))) * WIDE +
  ((((Math.floor(lon) + 180) % WIDE) + WIDE) % WIDE);

/** How much a shore winds that is so far off, from 0 to 1. Far from it nobody could tell. */
export const winding = (far: number, loose: number): number => ease((loose * 5 - far) / (loose * 3));
/** Moves a spot a little, by chance and always the same way, so that a straight line comes to wind. */
export function wound(p: Vec, by: number, loose: number, radius: number): Vec {
  let s = radius / (loose * BEND);
  let high = by / radius;
  let [x, y] = [0, 0];
  for (let i = 0; i < FINER; i++) {
    x += high * hills(p[0] * s + i * 5.7, p[1] * s - i * 3.1, p[2] * s + i * 9.3, ACROSS + i);
    y += high * hills(p[0] * s - i * 4.3, p[1] * s + i * 7.9, p[2] * s + i * 2.7, ALONG + i);
    s *= 2.03;
    high *= LESS;
  }
  const flat = Math.hypot(p[0], p[1]) || 1e-300;
  const [c, d] = [p[0] / flat, p[1] / flat];
  // x is to the east and y to the north
  const q: Vec = [p[0] - d * x - p[2] * c * y, p[1] + c * x - p[2] * d * y, p[2] + flat * y];
  const long = Math.hypot(...q);
  return [q[0] / long, q[1] / long, q[2] / long];
}

/** The number of each lake. An island in it, or one that runs over into it, has the same, so that both together are land. */
function numbered(lakes: Shores['lakes'] & object): number[] {
  const out: number[] = [];
  lakes.forEach((ring, n) => {
    const over = lakes.findIndex((other, k) => {
      if (k >= n) return false;
      for (let i = 0; i < ring.length; i += 2) if (inside(other, ring[i]!, ring[i + 1]!)) return true;
      return false;
    });
    out.push(over < 0 ? n : out[over]!);
  });
  return out;
}
function inside(ring: readonly number[], x: number, y: number): boolean {
  let is = false;
  for (let i = 0, k = ring.length - 2; i < ring.length; k = i, i += 2) {
    const [a, b, c, d] = [ring[i]!, ring[i + 1]!, ring[k]!, ring[k + 1]!];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) is = !is;
  }
  return is;
}

/** All shores of the Earth, ready to be asked. Their lines are cut into pieces, and each square knows those that cross it. */
export class Shored {
  readonly radius: number;
  /** How far the real shore may lie from its line, in metres. */
  readonly loose: number;
  readonly pieces: Float64Array;
  /** What each piece is the edge of: 1 for land, and for a lake twice its number, which begins at 1. */
  readonly of: Int32Array;
  /** How high the water of each lake lies, in metres. The first one is the sea. */
  readonly levels: Float64Array;
  /** Pieces that are only there because a map has to end somewhere. No water lies along them. */
  readonly seam: Uint8Array;
  readonly #first: Int32Array;
  readonly #list: Int32Array;
  /** For the spot of each square: 1 if it is on land, and twice the number of a lake more if it is in one. */
  readonly #is: Int32Array;

  /** `level` says how high the water of a lake lies, by the points of its shore. */
  constructor(
    { land, lakes = [], loose }: Shores,
    radius = EARTH,
    level: (ring: readonly number[]) => number = () => 0,
  ) {
    [this.radius, this.loose] = [radius, loose];
    this.levels = Float64Array.from([0, ...lakes.map(level)]);
    const rings = [...land, ...lakes];
    const most = rings.reduce((n, r) => n + r.length / 2, 0);
    this.pieces = new Float64Array(most * EACH);
    this.of = new Int32Array(most);
    this.seam = new Uint8Array(most);
    const numbers = numbered(lakes);
    const squares: number[] = [];
    const whose: number[] = [];
    let n = 0;
    rings.forEach((ring, r) => {
      const many = ring.length / 2;
      for (let i = 0; i < many; i++) {
        const k = (i + 1) % many;
        const [x, y, u, v] = [ring[i * 2]!, ring[i * 2 + 1]!, ring[k * 2]!, ring[k * 2 + 1]!];
        if (!put(this.pieces, n, onBall(x, y), onBall(u, v))) continue;
        this.of[n] = r < land.length ? 1 : (numbers[r - land.length]! + 1) * 2;
        this.seam[n] = Math.abs(x) > 179.9 && Math.abs(Math.abs(x) - Math.abs(u)) < 0.01 ? 1 : 0;
        // a ring that goes over the edge of the map goes on beyond it
        const w = u + Math.round((x - u) / 360) * 360;
        const [x0, x1] = [Math.floor(Math.min(x, w) - 0.03), Math.floor(Math.max(x, w) + 0.03)];
        const [y0, y1] = [Math.min(y, v) - 0.03, Math.max(y, v) + 0.03];
        for (let c = Math.floor(90 - y1); c <= Math.floor(90 - y0); c++) {
          for (let d = x0; d <= x1; d++) {
            squares.push(squareAt(d + 0.5, 89.5 - Math.min(TALL - 1, Math.max(0, c))));
            whose.push(n);
          }
        }
        n++;
      }
    });
    const first = new Int32Array(WIDE * TALL + 1);
    for (const s of squares) first[s + 1]!++;
    for (let s = 0; s < WIDE * TALL; s++) first[s + 1]! += first[s]!;
    const next = first.slice();
    const list = new Int32Array(squares.length);
    squares.forEach((s, i) => {
      list[next[s]!++] = whose[i]!;
    });
    [this.#first, this.#list] = [first, list];
    this.#is = this.#known();
  }

  #spot(s: number): Vec {
    return onBall((s % WIDE) - 180 + OFF_X, 90 - Math.floor(s / WIDE) - OFF_Y);
  }
  /** Goes from square to square, beginning in the sea at the north pole, and sees what it crosses on the way. */
  #known(): Int32Array {
    const is = new Int32Array(WIDE * TALL);
    const both = new Set<number>();
    const step = (from: number, to: number): void => {
      both.clear();
      for (const s of [from, to]) {
        for (let i = this.#first[s]!; i < this.#first[s + 1]!; i++) both.add(this.#list[i]!);
      }
      is[to] = both.size ? this.across(this.#spot(from), this.#spot(to), [...both], is[from]!) : is[from]!;
    };
    for (let y = 0; y < TALL; y++) {
      if (y) step((y - 1) * WIDE, y * WIDE);
      for (let x = 1; x < WIDE; x++) step(y * WIDE + x - 1, y * WIDE + x);
    }
    return is;
  }

  across(p: Vec, q: Vec, some: ArrayLike<number>, is: number): number {
    return crossed(this.pieces, this.of, p, q, some, 0, some.length, is);
  }
  /** The piece that was the nearest to the last spot, or -1. */
  nearest = -1;
  /** How far a spot is from the nearest of some pieces, in metres. */
  far(p: Vec, some: ArrayLike<number>, most: number): number {
    const { pieces, seam } = this;
    this.nearest = -1;
    let least = (most / this.radius) ** 2;
    for (let i = 0; i < some.length; i++) {
      const n = some[i]!;
      if (seam[n]) continue;
      const far = farFrom(pieces, n, p);
      if (far < least) [least, this.nearest] = [far, n];
    }
    return Math.sqrt(Math.max(0, least)) * this.radius;
  }
  /** The pieces in all squares that a round piece of ground may touch. */
  near(p: Vec, reach: number): Int32Array {
    const [lon, lat] = toLonLat(p);
    const off = (reach / this.radius) * (180 / Math.PI);
    const out = new Set<number>();
    const [top, foot] = [
      Math.max(0, Math.floor(90 - lat - off)),
      Math.min(TALL - 1, Math.floor(90 - lat + off)),
    ];
    for (let y = top; y <= foot; y++) {
      const flat = Math.cos((Math.min(89.9, Math.max(Math.abs(90 - y), Math.abs(89 - y))) * Math.PI) / 180);
      const wide = Math.min(180, off / flat);
      const [from, to] = [Math.floor(lon - wide), Math.floor(lon + wide)];
      for (let x = from; x <= Math.min(to, from + WIDE - 1); x++) {
        const s = squareAt(x + 0.5, 89.5 - y);
        for (let i = this.#first[s]!; i < this.#first[s + 1]!; i++) out.add(this.#list[i]!);
      }
    }
    return Int32Array.from(out);
  }
  /** Whether a spot is on land, by its square alone. */
  is(p: Vec): number {
    const [lon, lat] = toLonLat(p);
    const s = squareAt(lon, lat);
    const from = this.#first[s]!;
    const to = this.#first[s + 1]!;
    if (from === to) return this.#is[s]!;
    return this.across(this.#spot(s), p, this.#list.subarray(from, to), this.#is[s]!);
  }
}

/** The shores near one round piece of ground. */
export class Shore {
  readonly #all: Shored;
  readonly #middle: Vec;
  readonly #is: number;
  /** All pieces that matter for a small piece of ground. On a large one they are looked for in each square of the map. */
  readonly #some: Int32Array | undefined;
  readonly #squares = new Map<number, Int32Array>();
  readonly #most: number;
  /** Whether the spot that was asked about last is in a lake, and how high the nearest water lies, in metres. */
  lake = false;
  level = 0;

  /** `most` is how far off a shore still matters, if that is not left to how large the piece is. */
  constructor(all: Shored, middle: Vec, round: number, most?: number) {
    [this.#all, this.#middle] = [all, middle];
    this.#is = all.is(middle);
    const small = round < 9e4;
    // on a wide net it matters further off whether there is a shore
    this.#most = most ?? (small ? Math.min(INLAND, 5000 + round * 0.4 + all.loose * 3) : INLAND);
    this.#some = small ? all.near(middle, round + this.#most) : undefined;
  }
  /** There is no shore anywhere near, so that every spot is like the middle. */
  get none(): boolean {
    return this.#some?.length === 0;
  }

  /** Whether a spot is in the sea or in a lake, also if that is some way outside of the piece of ground. */
  wet(p: Vec): boolean {
    return this.#all.is(p) !== 1;
  }
  /** How far inland a spot is, in metres. It is less than nothing in the sea and in a lake. */
  inland(p: Vec): number {
    const all = this.#all;
    const most = this.#most;
    if (this.none) {
      this.lake = this.#is > 1;
      this.level = all.levels[this.#is >> 1]!;
      return this.#is === 1 ? most : -most;
    }
    const some = this.#some ?? this.#nearIn(p);
    const { loose } = all;
    let far = all.far(p, some, most);
    let q = p;
    const winds = winding(far, loose);
    if (winds > 0) {
      q = wound(p, loose * winds, loose, all.radius);
      far = all.far(q, some, most);
    }
    const is = this.#some ? all.across(this.#middle, q, some, this.#is) : all.is(q);
    this.lake = is > 1;
    const lake = is !== 1 ? is >> 1 : all.nearest < 0 ? 0 : all.of[all.nearest]! >> 1;
    this.level = all.levels[lake]!;
    return is === 1 ? far : -far;
  }
  /** The pieces that matter anywhere in the square of the map that a spot is in. */
  #nearIn(p: Vec): Int32Array {
    const [lon, lat] = toLonLat(p);
    const s = squareAt(lon, lat);
    let some = this.#squares.get(s);
    if (!some) {
      const middle = onBall(Math.floor(lon) + 0.5, Math.ceil(lat) - 0.5);
      some = this.#all.near(middle, this.#most + 8e4);
      this.#squares.set(s, some);
    }
    return some;
  }
}
