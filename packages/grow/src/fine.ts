import { EARTH, toLonLat, type Vec } from './cells.ts';
import type { Fine, FineSquare, LakePart } from './rules.ts';
import { crossed, EACH, farFrom, onBall, put, winding, wound } from './shore.ts';

/** One degree is cut into so many cells, each way. Each of them has a list of the pieces of shore that run through it. */
const CUTS = 10;
const [WIDE, TALL] = [360 * CUTS, 180 * CUTS];
/** In each cell there is one spot of which it is known whether it is land. */
const [OFF_X, OFF_Y] = [0.4871, 0.5213];
/** Where a line is cut off at the edge of its square it goes on a little, in degrees, so that nobody gets round its end. */
const ON = 0.0002;
/** Just inside the corner of a square, in degrees. That is where it is known what there is. */
const INSIDE = 0.0003;
/** On a piece of ground that is larger than this the coarser lines do, in metres from its middle. */
const LARGE = 3e5;
/** So many squares are kept, and one that could not be read is asked for again after so many thousandths of a second. */
const [KEEP, AGAIN] = [30, 20_000];

/** Whether a part of a lake was not there in a year. */
const missing = ({ from, to }: LakePart, year: number): boolean =>
  year < (from ?? Number.NEGATIVE_INFINITY) || year >= (to ?? Number.POSITIVE_INFINITY);
const within = ({ box }: LakePart, lon: number, lat: number): boolean =>
  !box || (lon >= box[0] && lat >= box[1] && lon <= box[2] && lat <= box[3]);

type Box = readonly [west: number, south: number, east: number, north: number];
/** The shores in one square, as pieces, and a list of them for each of its cells, row by row from the south-west corner. */
class Block {
  readonly pieces: Float64Array;
  /** What each piece is the edge of: 1 for land, and twice its number for a lake. The numbers begin at 1. */
  readonly of: Int32Array;
  /** How high the water of each lake lies, in metres. The first one is the sea. */
  readonly levels: Float64Array;
  readonly first: Int32Array;
  readonly list: Int32Array;
  /** The spot of each cell, and what there is. */
  readonly spots: Float64Array;
  readonly is: Int32Array;
  /** The parts of lakes that were not always there, each with the number of its lake. */
  readonly #parts: readonly (readonly [lake: number, part: LakePart])[];
  /** From where to where each of those goes in this square, in degrees, and its square kilometres. */
  readonly #rooms: readonly (readonly [box: Box, size: number])[];
  /** Those of them that are not there now, and which pieces of shore are not there because of that. */
  #gone: readonly (readonly [lake: number, part: LakePart])[] = [];
  #key = '';
  hidden: Uint8Array | undefined;
  used = 0;

  constructor(
    { corner, lines, lakes }: FineSquare,
    { step, cell }: Fine,
    west: number,
    south: number,
    level: (shore: readonly number[]) => number,
  ) {
    const n = cell * CUTS;
    const most = lines.reduce((all, [, points]) => all + points.length / 2, 0);
    this.pieces = new Float64Array(most * EACH);
    this.of = new Int32Array(most);
    this.levels = Float64Array.from([0, ...lakes.map(([, shore]) => level(shore))]);
    this.#parts = lakes.flatMap(([, , parts], i) => (parts ?? []).map((part) => [i + 1, part] as const));
    this.#rooms = this.#parts.map(([lake, { box }]) => {
      const own = lines.filter(([of]) => of >> 1 === lake).map(([, points]) => degrees(points, step));
      const [x, y] = [0, 1].map((k) => own.flatMap((at) => [...at.filter((_, i) => i % 2 === k)])) as [
        number[],
        number[],
      ];
      const [w, s, e, n] = box ?? [-180, -90, 180, 90];
      const room: Box = [
        ...([Math.max(w, Math.min(...x)), Math.max(s, Math.min(...y))] as const),
        ...([Math.min(e, Math.max(...x)), Math.min(n, Math.max(...y))] as const),
      ];
      return [room, lakes[lake - 1]![0]];
    });
    const cells: number[] = [];
    const whose: number[] = [];
    let many = 0;
    const cellOf = (off: number): number => Math.min(n - 1, Math.max(0, Math.floor(off * CUTS)));
    for (const [of, points] of lines) {
      const at = degrees(points, step);
      let last = onBall(at[0]!, at[1]!);
      for (let i = 2; i < at.length; i += 2) {
        const [x, y, u, v] = [at[i - 2]!, at[i - 1]!, at[i]!, at[i + 1]!];
        const next = onBall(u, v);
        const from = last;
        last = next;
        if (!put(this.pieces, many, from, next)) continue;
        this.of[many] = of;
        // a long piece runs a little to one side of the straight line on the map
        const room = 0.002 + 0.0011 * (u - x) ** 2;
        const [a, b] = [cellOf(Math.min(x, u) - west - room), cellOf(Math.max(x, u) - west + room)];
        const [c, d] = [cellOf(Math.min(y, v) - south - room), cellOf(Math.max(y, v) - south + room)];
        for (let j = c; j <= d; j++)
          for (let k = a; k <= b; k++) {
            cells.push(j * n + k);
            whose.push(many);
          }
        many++;
      }
    }
    this.first = new Int32Array(n * n + 1);
    for (const c of cells) this.first[c + 1]!++;
    for (let c = 0; c < n * n; c++) this.first[c + 1]! += this.first[c]!;
    const next = this.first.slice();
    this.list = new Int32Array(cells.length);
    cells.forEach((c, i) => {
      this.list[next[c]!++] = whose[i]!;
    });
    this.spots = new Float64Array(n * n * 3);
    for (let c = 0; c < n * n; c++)
      this.spots.set(
        onBall(west + ((c % n) + OFF_X) / CUTS, south + (Math.floor(c / n) + OFF_Y) / CUTS),
        c * 3,
      );
    this.is = this.#known(n, many, corner, onBall(west + INSIDE, south + INSIDE));
  }
  /** From now on it is as it was in that year. Where a lake was not there yet there is land, and no shore. */
  at(year: number): void {
    if (!this.#parts.length) return;
    const key = this.#parts.map(([, part]) => +missing(part, year)).join('');
    if (key === this.#key) return;
    this.#key = key;
    this.#gone = this.#parts.filter(([, part]) => missing(part, year));
    this.hidden = this.#gone.length ? new Uint8Array(this.of.length) : undefined;
    this.hidden?.forEach((_, i, all) => {
      const of = this.of[i]!;
      const k = i * EACH;
      if (of > 1 && this.dry(of >> 1, this.pieces.subarray(k, k + 3) as unknown as Vec)) all[i] = 1;
    });
  }
  /** The years in which a lake comes or goes that is within such a box, in degrees, and of so many square kilometres or more. */
  *changes([west, south, east, north]: Box, least: number): Iterable<number> {
    for (const [i, [[w, s, e, n], size]] of this.#rooms.entries()) {
      if (size < least || w > east || e < west || s > north || n < south) continue;
      const { from, to } = this.#parts[i]![1];
      if (from !== undefined) yield from;
      if (to !== undefined) yield to;
    }
  }
  /** Whether a spot of a lake is on land now, because that part of the lake is not there. */
  dry(lake: number, p: Vec): boolean {
    if (!this.#gone.some(([n]) => n === lake)) return false;
    const [lon, lat] = toLonLat(p);
    return this.#gone.some(([n, part]) => n === lake && within(part, lon, lat));
  }
  spot(c: number): Vec {
    return [this.spots[c * 3]!, this.spots[c * 3 + 1]!, this.spots[c * 3 + 2]!];
  }
  /** Goes from cell to cell, beginning at the corner, and sees what it crosses on the way. */
  #known(n: number, many: number, corner: number, start: Vec): Int32Array {
    const { pieces, of, first, list } = this;
    const is = new Int32Array(n * n);
    const met = new Int32Array(many).fill(-1);
    const both = new Int32Array(many);
    const go = (from: Vec, before: number, c: number, was: number): void => {
      let k = 0;
      for (const cell of before < 0 ? [c] : [before, c])
        for (let i = first[cell]!; i < first[cell + 1]!; i++) {
          const piece = list[i]!;
          if (met[piece] === c) continue;
          met[piece] = c;
          both[k++] = piece;
        }
      is[c] = crossed(pieces, of, from, this.spot(c), both, 0, k, was);
    };
    go(start, -1, 0, corner);
    for (let j = 0; j < n; j++) {
      if (j) go(this.spot((j - 1) * n), (j - 1) * n, j * n, is[(j - 1) * n]!);
      for (let c = j * n + 1; c < (j + 1) * n; c++) go(this.spot(c - 1), c - 1, c, is[c - 1]!);
    }
    return is;
  }
}
/** The points of a line in degrees. Where it was cut off at the edge of its square, it goes on a little. */
function degrees(points: readonly number[], step: number): Float64Array {
  const at = Float64Array.from(points);
  for (let i = 2; i < at.length; i++) at[i]! += at[i - 2]!;
  const n = at.length;
  const shut = at[0] === at[n - 2] && at[1] === at[n - 1];
  for (let i = 0; i < n; i++) at[i]! *= step;
  if (shut || n < 4) return at;
  const on = (end: number, before: number): void => {
    const [dx, dy] = [at[end]! - at[before]!, at[end + 1]! - at[before + 1]!];
    const long = Math.hypot(dx, dy) || 1;
    at[end]! += (dx / long) * ON;
    at[end + 1]! += (dy / long) * ON;
  };
  on(0, 2);
  on(n - 2, n - 4);
  return at;
}

/** The shores of today as closely as they are known. Only the squares near somebody are read, and few of them are kept. */
export class FineShores {
  readonly radius: number;
  readonly loose: number;
  readonly #how: Fine;
  readonly #level: (shore: readonly number[]) => number;
  /** So many squares there are from west to east, and so many cells in one of them, each way. */
  readonly #across: number;
  readonly #cells: number;
  readonly #blocks = new Map<number, Block>();
  readonly #coming = new Map<number, Promise<void>>();
  /** When those may be asked for again that could not be read. */
  readonly #lost = new Map<number, number>();
  #uses = 0;

  /** `level` says how high the water of a lake lies, by the points of its shore. */
  constructor(how: Fine, radius = EARTH, level: (shore: readonly number[]) => number = () => 0) {
    [this.radius, this.loose, this.#how, this.#level] = [radius, how.loose, how, level];
    [this.#across, this.#cells] = [360 / how.cell, how.cell * CUTS];
  }
  /** How far off a shore still matters for such a piece of ground, in metres. */
  most(round: number): number {
    return 5000 + this.loose * 3 + round * 0.1;
  }
  /** The squares with a shore in them that a round piece of ground may touch, by their numbers. */
  #squares(p: Vec, round: number): number[] {
    const { cell, rows } = this.#how;
    const [lon, lat] = toLonLat(p);
    const off = ((round + this.most(round) + this.loose) / this.radius) * (180 / Math.PI);
    const flat = Math.cos((Math.min(89.9, Math.abs(lat) + off) * Math.PI) / 180);
    const wide = Math.min(180, off / flat);
    const [top, foot] = [Math.floor((90 - lat - off) / cell), Math.floor((90 - lat + off) / cell)];
    const west = Math.floor((lon + 180 - wide) / cell);
    const east = Math.min(west + this.#across - 1, Math.floor((lon + 180 + wide) / cell));
    const out: number[] = [];
    for (let y = Math.max(0, top); y <= Math.min(rows.length - 1, foot); y++)
      for (let x = west; x <= east; x++) {
        const column = ((x % this.#across) + this.#across) % this.#across;
        if (rows[y]![column] === 'x') out.push(y * this.#across + column);
      }
    return out;
  }
  /** What has to be read before the shores round a spot are known, or nothing if they are, or if the coarser ones do. */
  reads(p: Vec, round: number): Promise<unknown> | undefined {
    if (round > LARGE) return undefined;
    const now = Date.now();
    const some = this.#squares(p, round).filter(
      (n) => !this.#blocks.has(n) && !((this.#lost.get(n) ?? 0) > now),
    );
    return some.length ? Promise.all(some.map((n) => this.#read(n))) : undefined;
  }
  #read(n: number): Promise<void> {
    let own = this.#coming.get(n);
    if (!own) {
      own = this.#how.read(Math.floor(n / this.#across), n % this.#across).then(
        (square) => {
          this.#cut(n, square);
          this.#coming.delete(n);
          this.#forget();
        },
        () => {
          // without it the coarser lines do
          this.#lost.set(n, Date.now() + AGAIN);
          this.#coming.delete(n);
        },
      );
      this.#coming.set(n, own);
    }
    return own;
  }
  #cut(n: number, square: FineSquare): void {
    const { cell } = this.#how;
    const [west, south] = [(n % this.#across) * cell - 180, 90 - (Math.floor(n / this.#across) + 1) * cell];
    const block = new Block(square, this.#how, west, south, this.#level);
    block.used = ++this.#uses;
    this.#blocks.set(n, block);
  }
  /** Lets go of the squares that nobody has needed for the longest time. */
  #forget(): void {
    if (this.#blocks.size <= KEEP) return;
    const [[oldest] = [undefined]] = [...this.#blocks].sort((a, b) => a[1].used - b[1].used);
    if (oldest !== undefined) this.#blocks.delete(oldest);
  }
  /**
   * The shore near a round piece of ground in a year, or nothing if it is too large for that, or not all has been read. The one
   * before it does not hold any more after that.
   */
  near(middle: Vec, round: number, year: number, cell = 0): FineShore | undefined {
    this.changes = [];
    if (round > LARGE) return undefined;
    const some = this.#squares(middle, round);
    if (some.some((n) => !this.#blocks.has(n))) return undefined;
    const [lon, lat] = toLonLat(middle);
    const off = ((round + this.most(round)) / this.radius) * (180 / Math.PI);
    const wide = off / Math.cos((Math.min(89.9, Math.abs(lat) + off) * Math.PI) / 180);
    for (const n of some) {
      const block = this.#blocks.get(n)!;
      block.at(year);
      block.used = ++this.#uses;
      // on a net with such cells a smaller lake can not be seen
      const least = (cell / 1000) ** 2;
      this.changes.push(...block.changes([lon - wide, lat - off, lon + wide, lat + off], least));
    }
    return new FineShore(this, middle, round);
  }
  /** The years in which a lake comes or goes near the piece of ground that `near` was asked about last. */
  changes: number[] = [];

  /** What was found last: the nearest piece, how far it is, squared on a ball of 1, and the square that it is in. */
  #piece = -1;
  #least = 0;
  #whose: Block | undefined;
  /** How far a spot is from the nearest shore, in metres. It is not looked for further than `most`. */
  far(p: Vec, most: number): number {
    const [lon, lat] = toLonLat(p);
    const [u, v] = [(lon + 180) * CUTS, Math.min(TALL - 1e-9, (lat + 90) * CUTS)];
    const [x, y] = [Math.floor(u), Math.floor(v)];
    const cell = Math.PI / 180 / CUTS;
    const far = most / this.radius;
    [this.#piece, this.#least, this.#whose] = [-1, far * far, undefined];
    // the cell that it is in, and then those round it, further and further out, until nothing nearer can be left
    this.#row(p, y, x, x);
    let [low, top, wide] = [y, y, 0];
    for (let r = 1; ; r++) {
      const [a, b] = [Math.max(0, y - r), Math.min(TALL - 1, y + r)];
      const pole = Math.max(Math.abs(a / CUTS - 90), Math.abs((b + 1) / CUTS - 90));
      const flat = Math.max(1e-3, Math.cos((pole * Math.PI) / 180));
      const out = Math.min(WIDE / 2 - 1, Math.ceil(r / flat));
      for (let j = a; j <= b; j++) {
        // cells that are further off than what has been found need not be looked at
        const gap = (j < y ? v - j - 1 : j > y ? j - v : 0) * cell;
        const room = this.#least - gap * gap;
        if (room <= 0) continue;
        const reach = Math.sqrt(room) / cell / flat;
        const [from, to] = [
          Math.max(x - out, Math.floor(u - reach)),
          Math.min(x + out, Math.floor(u + reach)),
        ];
        if (j < low || j > top) this.#row(p, j, from, to);
        else {
          this.#row(p, j, from, x - wide - 1);
          this.#row(p, j, x + wide + 1, to);
        }
      }
      [low, top, wide] = [a, b, out];
      const sure = r * cell;
      if (sure >= far || this.#least <= sure * sure) break;
    }
    return Math.sqrt(Math.max(0, this.#least)) * this.radius;
  }
  /** Looks through the cells of one row. */
  #row(p: Vec, j: number, from: number, to: number): void {
    const n = this.#cells;
    const row = this.#how.rows.length - 1 - Math.floor(j / n);
    for (let x = from; x <= to; ) {
      const at = ((x % WIDE) + WIDE) % WIDE;
      const last = Math.min(to, x + n - 1 - (at % n));
      const block = this.#blocks.get(row * this.#across + Math.floor(at / n));
      if (block) {
        const { pieces, first, list, hidden } = block;
        const c = (j % n) * n + (at % n);
        const end = first[c + last - x + 1]!;
        for (let i = first[c]!; i < end; i++) {
          const own = list[i]!;
          if (hidden?.[own]) continue;
          const far = farFrom(pieces, own, p);
          if (far < this.#least) [this.#least, this.#piece, this.#whose] = [far, own, block];
        }
      }
      x = last + 1;
    }
  }
  /** What there is at a spot: 0 for sea, 1 for land, and more in a lake. `height` is then for its water. */
  is(p: Vec): number {
    const [lon, lat] = toLonLat(p);
    const n = this.#cells;
    const x = Math.floor((lon + 180) * CUTS) % WIDE;
    const y = Math.min(TALL - 1, Math.max(0, Math.floor((lat + 90) * CUTS)));
    const [row, column] = [this.#how.rows.length - 1 - Math.floor(y / n), Math.floor(x / n)];
    const block = this.#blocks.get(row * this.#across + column);
    if (!block) {
      this.height = 0;
      return this.#how.rows[row]![column] === '#' ? 1 : 0;
    }
    const c = (y % n) * n + (x % n);
    const [from, to] = [block.first[c]!, block.first[c + 1]!];
    const is =
      from === to
        ? block.is[c]!
        : crossed(block.pieces, block.of, block.spot(c), p, block.list, from, to, block.is[c]!);
    if (is > 1 && block.dry(is >> 1, p)) {
      this.height = 0;
      return 1;
    }
    this.height = block.levels[is >> 1] ?? 0;
    return is;
  }
  /** Whether a spot is in the sea or in a lake. It is not if the square that it lies in has not been read. */
  wet(p: Vec): boolean {
    const [lon, lat] = toLonLat(p);
    const { cell, rows } = this.#how;
    const row = Math.min(rows.length - 1, Math.floor((90 - lat) / cell));
    const column = Math.floor((lon + 180) / cell) % this.#across;
    const known = rows[row]![column] !== 'x' || this.#blocks.has(row * this.#across + column);
    return known && this.is(p) !== 1;
  }
  /** How high the water lies where `is` was asked last, in metres. */
  height = 0;
  /** The same for the shore that `far` has found. */
  get shoreHeight(): number {
    return this.#whose ? (this.#whose.levels[this.#whose.of[this.#piece]! >> 1] ?? 0) : 0;
  }
}

/** The shore near one round piece of ground, from squares that have been read. */
export class FineShore {
  readonly #all: FineShores;
  readonly #most: number;
  readonly #is: number;
  /** There is no shore anywhere near, so that every spot is like the middle. */
  readonly none: boolean;
  /** Whether the spot that was asked about last is in a lake, and how high the nearest water lies, in metres. */
  lake: boolean;
  level: number;

  constructor(all: FineShores, middle: Vec, round: number) {
    [this.#all, this.#most] = [all, all.most(round)];
    const near = round + this.#most;
    this.none = all.far(middle, near) >= near * 0.9999;
    this.#is = all.is(middle);
    [this.lake, this.level] = [this.#is > 1, all.height];
  }
  /** Whether a spot is in the sea or in a lake, also if that is some way outside of the piece of ground. */
  wet(p: Vec): boolean {
    return this.#all.wet(p);
  }
  /** How far inland a spot is, in metres. It is less than nothing in the sea and in a lake. */
  inland(p: Vec): number {
    const [all, most] = [this.#all, this.#most];
    if (this.none) return this.#is === 1 ? most : -most;
    const { loose } = all;
    let far = all.far(p, most);
    let q = p;
    const winds = winding(far, loose);
    if (winds > 0) {
      q = wound(p, loose * winds, loose, all.radius);
      far = all.far(q, most);
    }
    const is = all.is(q);
    this.lake = is > 1;
    this.level = is === 1 ? all.shoreHeight : all.height;
    return is === 1 ? far : -far;
  }
}
