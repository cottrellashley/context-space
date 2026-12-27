import {
  closeSync,
  existsSync,
  fstatSync,
  mkdirSync,
  openSync,
  readSync,
  renameSync,
  writeSync,
} from 'node:fs';
import { endianness } from 'node:os';
import { join } from 'node:path';
import type { Vec3 } from '@hkp/contract';
import type { Net } from './recipe.ts';
import type { Rules } from './tiles.ts';

const READ = {
  i8: Int8Array,
  u8: Uint8Array,
  i16: Int16Array,
  u16: Uint16Array,
  i32: Int32Array,
  u32: Uint32Array,
  f32: Float32Array,
  f64: Float64Array,
} as const;

/** Colours are kept as the eye sees them. Their mean is taken as light, or edges would come out too dark. */
const toLight = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const fromLight = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

/** Pieces of a file are kept in squares of this many numbers a side. */
export const SIDE = 256;

/**
 * One level of a source: the file itself, or a smaller copy in which each number is the mean of four. A copy has one band
 * more, which says how much of each mean was measured. At the edge of a source, or of a hole in it, that is not all.
 */
export class Sheet {
  readonly width: number;
  readonly height: number;
  readonly bands: number;
  /** 0 is the source. Each level after it has half as many numbers along each side. */
  readonly level: number;
  readonly #file: number;
  readonly #skip: number;
  readonly #of: (typeof READ)[keyof typeof READ];
  readonly #swap: boolean;
  readonly #change: (v: number) => number;
  readonly #kept = new Map<number, Float32Array>();
  readonly #most: number;
  constructor(
    file: number,
    level: number,
    { width, height, bands = 1, numbers, order = 'little', skip = 0 }: Net,
    change: (v: number) => number,
    room: number,
  ) {
    this.width = width;
    this.height = height;
    this.bands = bands;
    this.level = level;
    this.#file = file;
    this.#skip = skip;
    this.#of = READ[numbers];
    this.#swap = this.#of.BYTES_PER_ELEMENT > 1 && (order === 'little') !== (endianness() === 'LE');
    this.#change = change;
    this.#most = Math.max(8, Math.floor(room / (SIDE * SIDE * bands * 4)));
  }
  /** Reads numbers of one row into a list. Not a number where nothing was measured. */
  row(y: number, x: number, count: number, out: Float32Array, at: number): void {
    const size = this.#of.BYTES_PER_ELEMENT;
    const n = count * this.bands;
    const bytes = Buffer.alloc(n * size);
    const from = this.#skip + (y * this.width + x) * this.bands * size;
    if (readSync(this.#file, bytes, 0, bytes.length, from) !== bytes.length)
      throw new Error(`The file ends in row ${y}, and should have ${this.height}`);
    if (this.#swap) ({ 2: () => bytes.swap16(), 4: () => bytes.swap32(), 8: () => bytes.swap64() })[size]!();
    const list = new this.#of(bytes.buffer as ArrayBuffer, bytes.byteOffset, n);
    for (let i = 0; i < n; i++) out[at + i] = this.#change(list[i]!);
  }
  /** The square that a number lies in, from memory if it was used not long ago. */
  square(x: number, y: number): Float32Array {
    const [across, down] = [Math.floor(x / SIDE), Math.floor(y / SIDE)];
    const name = down * 65_536 + across;
    let s = this.#kept.get(name);
    if (s) {
      // the last one used stands at the end. Most of the time it is there already
      if (this.#last !== name) {
        this.#kept.delete(name);
        this.#kept.set(name, s);
      }
    } else {
      s = new Float32Array(SIDE * SIDE * this.bands).fill(Number.NaN);
      const [left, top] = [across * SIDE, down * SIDE];
      const count = Math.min(SIDE, this.width - left);
      for (let r = 0; r < Math.min(SIDE, this.height - top); r++) {
        this.row(top + r, left, count, s, r * SIDE * this.bands);
      }
      this.#kept.set(name, s);
      for (const old of this.#kept.keys()) {
        if (this.#kept.size <= this.#most) break;
        this.#kept.delete(old);
      }
    }
    this.#last = name;
    return s;
  }
  #last = -1;
}

/**
 * A source of any size. It is read a little at a time, so a file of many gigabytes needs no more memory than a small one.
 * Beside it lie smaller copies of it, each half as large as the last, and coarse tiles are made from those.
 */
export class Sheets {
  readonly net: Net;
  readonly all: readonly Sheet[];
  /** Whether it goes all the way round the globe. */
  readonly round: boolean;
  readonly #radius: number;
  readonly #west: number;
  readonly #north: number;
  readonly #lonStep: number;
  readonly #latStep: number;

  constructor(
    net: Net,
    file: string,
    cache: string,
    { radius, light, nearest, blend }: Pick<Rules, 'radius' | 'light' | 'nearest' | 'blend'>,
    room = 2 ** 28,
  ) {
    this.#radius = radius;
    let [width, [west, east], [north, south]] = [net.width, net.lon, net.lat];
    if (net.edges) {
      const [a, b] = [(east - west) / (width - 1) / 2, (south - north) / (net.height - 1) / 2];
      [west, east, north, south] = [west - a, east + a, north - b, south + b];
    }
    this.#lonStep = (east - west) / width;
    this.#latStep = (south - north) / net.height;
    this.round = Math.abs(net.lon[1] - net.lon[0]) >= 360 - 1e-9;
    // the last column of such a file is the first one over again
    if (this.round && net.edges) width--;
    this.#west = west;
    this.#north = north;
    this.net = net;

    const top = READ[net.numbers].BYTES_PER_ELEMENT;
    const most = light ? 256 ** top - 1 : 1;
    const { times = 1, plus = 0, none } = net;
    const change = light
      ? (v: number): number => (v === none ? Number.NaN : toLight(v / most))
      : (v: number): number => (v === none ? Number.NaN : v * times + plus);
    const fd = openSync(file, 'r');
    const needs = (net.skip ?? 0) + net.width * net.height * (net.bands ?? 1) * top;
    if (fstatSync(fd).size < needs)
      throw new Error(`${file} is too short. It needs ${needs} bytes and has ${fstatSync(fd).size}`);
    const sheets = [new Sheet(fd, 0, net, change, room / 2)];
    mkdirSync(cache, { recursive: true });
    // numbers without a mean have no smaller copies. Only an edge that is blended asks how much is known round it
    for (let last = sheets[0]!, w = width; !nearest || blend; ) {
      // half a number cannot be shared out round the globe, so there it ends
      if (Math.min(w, last.height) < 64 || (this.round && w % 2)) break;
      const next = join(cache, `${last.level + 1}.means`);
      const size = { width: Math.ceil(w / 2), height: Math.ceil(last.height / 2) };
      if (!existsSync(next)) halve(last, w, size, next);
      const bands = (net.bands ?? 1) + 1;
      const small: Net = { ...net, ...size, bands, numbers: 'f32', order: 'little', skip: 0 };
      last = new Sheet(openSync(next, 'r'), last.level + 1, small, (v) => v, room / 8);
      sheets.push(last);
      w = size.width;
    }
    this.all = sheets;
    this.#width = width;
    this.#east = Float64Array.from({ length: width * 2 }, (_, i) => {
      const a = ((west + ((i >> 1) + 0.5) * this.#lonStep) * Math.PI) / 180;
      return i % 2 ? Math.sin(a) : Math.cos(a);
    });
  }
  readonly #width: number;
  /** For each column, how far it points along x and along y. */
  readonly #east: Float64Array;

  /** How far apart the numbers of the source are on the ground, from north to south. */
  get grain(): number {
    return ((Math.abs(this.#latStep) * Math.PI) / 180) * this.#radius;
  }
  /** Where a row and a column of the source lie, as straight up. */
  up(x: number, y: number): Vec3 {
    const b = ((this.#north + (y + 0.5) * this.#latStep) * Math.PI) / 180;
    const flat = Math.cos(b);
    return [flat * this.#east[x * 2]!, flat * this.#east[x * 2 + 1]!, Math.sin(b)];
  }
  /** Row and column of the source at a direction. They go on past the edges. */
  at([x, y, z]: Vec3): readonly [x: number, y: number] {
    let lon = (Math.atan2(y, x) * 180) / Math.PI;
    const middle = this.#west + (this.#lonStep * this.#width) / 2;
    lon += 360 * Math.round((middle - lon) / 360);
    const lat = (Math.asin(Math.max(-1, Math.min(1, z))) * 180) / Math.PI;
    return [(lon - this.#west) / this.#lonStep - 0.5, (lat - this.#north) / this.#latStep - 0.5];
  }
  get width(): number {
    return this.#width;
  }

  /** The numbers of the source that lie closest to a direction, into `out`. It gives back 1 if they were measured, or else 0. */
  nearest(up: Vec3, out: Float64Array): number {
    out.fill(Number.NaN);
    const sheet = this.all[0]!;
    // the pole lies half a number beyond the first row or the last, and a little more once it is worked out
    const [px, py] = this.at(up);
    let x = Math.round(px);
    const y = Math.round(Math.max(-0.4, Math.min(sheet.height - 0.6, py)));
    if (Math.abs(py - y) > 0.5 + 1e-6) return 0;
    if (this.round) x = ((x % this.#width) + this.#width) % this.#width;
    if (x < 0 || x >= this.#width) return 0;
    const [square, i] = [sheet.square(x, y), ((y % SIDE) * SIDE + (x % SIDE)) * sheet.bands];
    for (let b = 0; b < out.length; b++) out[b] = square[i + b]!;
    return Number.isNaN(out[0]!) ? 0 : 1;
  }

  /**
   * The mean of the source round a direction, as wide as `grain`, into `out` for each band. It gives back how much of
   * what it looked at was measured, from 0 to 1. The same direction always gives the same number, whichever tile asks.
   */
  mean(up: Vec3, grain: number, out: Float64Array): number {
    const bands = out.length;
    out.fill(0);
    const [px, py] = this.at(up);
    const high = Math.max(1e-9, Math.hypot(up[0], up[1]));
    const tall = grain / this.grain;
    const wide = grain / (((Math.abs(this.#lonStep) * Math.PI) / 180) * this.#radius * high);
    const level = Math.max(
      0,
      Math.min(this.all.length - 1, Math.floor(Math.log2(Math.max(1, Math.min(tall, wide))) + 1e-9)),
    );
    const sheet = this.all[level]!;
    const n = 2 ** level;
    const width = level ? sheet.width : this.#width;
    // a tent: most weight in the middle and none at its edges, which are never nearer than the next number
    const hx = Math.min(width / 2, Math.max(1, wide / n));
    const hy = Math.max(1, tall / n);
    const [x, y] = [(px + 0.5) / n - 0.5, (py + 0.5) / n - 0.5];
    const [x0, x1] = [Math.floor(x - hx) + 1, Math.ceil(x + hx) - 1];
    let [all, known] = [0, 0];
    for (let r = Math.floor(y - hy) + 1; r < y + hy; r++) {
      const wy = 1 - Math.abs(r - y) / hy;
      const row = Math.max(0, Math.min(sheet.height - 1, r));
      // beyond the last row there is nothing, unless that row is the pole
      const off = (r < 0 || r >= sheet.height) && !this.#pole(r < 0);
      const inRow = (row % SIDE) * SIDE;
      let [square, across] = [undefined as Float32Array | undefined, -1];
      for (let c = x0; c <= x1; c++) {
        let w = wy * (1 - Math.abs(c - x) / hx);
        if (w <= 0) continue;
        all += w;
        let col = c;
        if (this.round) col = ((c % width) + width) % width;
        else if (c < 0 || c >= width) continue;
        if (off) continue;
        const here = col - (col % SIDE);
        if (!square || here !== across) [square, across] = [sheet.square(col, row), here];
        const i = (inRow + (col % SIDE)) * sheet.bands;
        const first = square[i]!;
        if (Number.isNaN(first)) continue;
        if (level) w *= square[i + bands]!;
        known += w;
        out[0]! += w * first;
        for (let b = 1; b < bands; b++) out[b]! += w * square[i + b]!;
      }
    }
    for (let b = 0; b < bands; b++) out[b] = known ? out[b]! / known : Number.NaN;
    return all ? known / all : 0;
  }
  #pole(first: boolean): boolean {
    const lat = first ? this.net.lat[0] : this.net.lat[1];
    return Math.abs(lat) > 90 - 1e-6;
  }
}

/** Writes a copy with half as many numbers along each side, two rows at a time. */
function halve(from: Sheet, width: number, to: { width: number; height: number }, file: string): void {
  // a copy says of each number how much of it was measured, and the source does not have to
  const bands = from.level ? from.bands - 1 : from.bands;
  // it gets its name when it is whole, so that half a file is never taken for one
  const part = `${file}.${process.pid}.part`;
  const out = openSync(part, 'w');
  const rows = [0, 1].map(() => new Float32Array(width * from.bands));
  const row = new Float32Array(to.width * (bands + 1));
  const sums = new Float64Array(bands);
  for (let y = 0; y < to.height; y++) {
    const some = rows.slice(0, Math.min(2, from.height - y * 2));
    some.forEach((r, i) => void from.row(y * 2 + i, 0, width, r, 0));
    for (let x = 0; x < to.width; x++) {
      let known = 0;
      sums.fill(0);
      for (const r of some) {
        for (let k = 0; k < 2 && x * 2 + k < width; k++) {
          const at = (x * 2 + k) * from.bands;
          if (Number.isNaN(r[at]!)) continue;
          const w = from.level ? r[at + bands]! : 1;
          known += w;
          for (let b = 0; b < bands; b++) sums[b]! += w * r[at + b]!;
        }
      }
      const at = x * (bands + 1);
      for (let b = 0; b < bands; b++) row[at + b] = known ? sums[b]! / known : Number.NaN;
      row[at + bands] = known / 4;
    }
    writeSync(out, new Uint8Array(row.buffer));
  }
  closeSync(out);
  renameSync(part, file);
}
