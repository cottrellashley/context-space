import { toLonLat, type Vec } from './cells.ts';
import type { Chart } from './rules.ts';

/** The numbers of the four cells round a spot, and how much of each there is, which is 1 for all of them together. */
export interface Near {
  readonly codes: Uint16Array;
  readonly parts: Float64Array;
}

/** Which numbers are wanted: all as they are, or only those of the land or of the sea, as far as those go on. */
export type Side = 'all' | 'land' | 'sea';

/** What a map looks like once it has been unfolded: a number for each cell, and the same for each side of the shores. */
interface Unfolded {
  readonly all: Uint16Array;
  land?: Uint16Array;
  sea?: Uint16Array;
}
/** There can be a map for each age of the Earth, and only so many are kept unfolded. */
const OPEN = 8;
const open = new Set<Charted>();
/** Folds up the maps that have been open for the longest time. No piece of ground may be growing from them. */
export function tidy(): void {
  for (const old of open) {
    if (open.size <= OPEN) return;
    open.delete(old);
    old.fold();
  }
}

/** A map of the whole Earth, ready to be asked. */
export class Charted {
  readonly chart: Chart;
  #open: Unfolded | undefined;
  #codes: ReadonlySet<number> | undefined;
  readonly #wide: number;
  readonly #tall: number;

  constructor(chart: Chart) {
    this.chart = chart;
    [this.#wide, this.#tall] = [Math.round(360 / chart.cell), Math.round(180 / chart.cell)];
  }
  /** Every number that there is on it. */
  get codes(): ReadonlySet<number> {
    this.#codes ??= new Set(this.#unfold().all);
    return this.#codes;
  }
  fold(): void {
    this.#open = undefined;
  }
  #unfold(): Unfolded {
    if (this.#open) return this.#open;
    const { name, rows } = this.chart;
    const all = new Uint16Array(this.#wide * this.#tall);
    if (rows.length !== this.#tall) throw new Error(`The map ${name} has ${rows.length} rows`);
    rows.forEach((row, y) => {
      let x = 0;
      for (let i = 0; i < row.length; i += 2) {
        all.fill(row[i]!, y * this.#wide + x, y * this.#wide + x + row[i + 1]!);
        x += row[i + 1]!;
      }
      if (x !== this.#wide) throw new Error(`Row ${y} of the map ${name} has ${x} cells`);
    });
    this.#open = { all };
    open.add(this);
    return this.#open;
  }

  /** The numbers of one side only. Where there are none, those of the nearest cell stand, so that a shore can run anywhere. */
  #of(side: Side): Uint16Array {
    const own = this.#open ?? this.#unfold();
    if (side === 'all' || !this.chart.sea) return own.all;
    own[side] ??= this.#filled(own.all, side);
    return own[side];
  }
  #filled(all: Uint16Array, side: Side): Uint16Array {
    const [wide, tall] = [this.#wide, this.#tall];
    const sea = new Set(this.chart.sea);
    const out = all.slice();
    const done = new Uint8Array(out.length);
    const line = new Int32Array(out.length);
    let end = 0;
    for (let k = 0; k < out.length; k++) {
      if (sea.has(out[k]!) !== (side === 'sea')) continue;
      done[k] = 1;
      line[end++] = k;
    }
    if (!end) return out;
    for (let i = 0; i < end; i++) {
      const k = line[i]!;
      const [x, y] = [k % wide, Math.floor(k / wide)];
      const four = [y * wide + ((x + 1) % wide), y * wide + ((x + wide - 1) % wide)];
      if (y) four.push(k - wide);
      if (y < tall - 1) four.push(k + wide);
      for (const n of four) {
        if (done[n]) continue;
        done[n] = 1;
        out[n] = out[k]!;
        line[end++] = n;
      }
    }
    return out;
  }

  /** What is round a spot. It goes over from the middle of one cell to the middle of the next. */
  near(p: Vec, out: Near, side: Side = 'all'): void {
    const from = this.#of(side);
    const [lon, lat] = toLonLat(p);
    const [wide, tall] = [this.#wide, this.#tall];
    const x = (lon + 180) / this.chart.cell - 0.5;
    const y = (90 - lat) / this.chart.cell - 0.5;
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - i, y - j];
    for (let k = 0; k < 4; k++) {
      const [a, b] = [k & 1, k >> 1];
      const row = Math.min(tall - 1, Math.max(0, j + b));
      out.codes[k] = from[row * wide + ((((i + a) % wide) + wide) % wide)]!;
      out.parts[k] = (a ? u : 1 - u) * (b ? v : 1 - v);
    }
  }

  /** The numbers of all cells that a round piece of ground may touch. `reach` is in radians. */
  around(p: Vec, reach: number, side: Side = 'all'): ReadonlySet<number> {
    const { cell } = this.chart;
    const from = this.#of(side);
    const [lon, lat] = toLonLat(p);
    const off = (reach * 180) / Math.PI + cell;
    if (off > 40) return this.codes;
    const [wide, tall] = [this.#wide, this.#tall];
    const out = new Set<number>();
    const first = Math.max(0, Math.floor((90 - lat - off) / cell));
    const last = Math.min(tall - 1, Math.floor((90 - lat + off) / cell));
    for (let y = first; y <= last; y++) {
      // towards the poles the same way over the ground is more degrees
      const flat = Math.cos((Math.min(89.9, Math.abs(90 - (y + 0.5) * cell) + cell) * Math.PI) / 180);
      const many = Math.min(wide / 2, Math.ceil(off / cell / flat));
      const middle = Math.floor((lon + 180) / cell);
      for (let x = middle - many; x <= middle + many; x++)
        out.add(from[y * wide + (((x % wide) + wide) % wide)]!);
    }
    return out;
  }
}
