import { toLonLat, type Vec } from './cells.ts';
import type { Chart } from './rules.ts';

/** The numbers of the four cells round a spot, and how much of each there is, which is 1 for all of them together. */
export interface Near {
  readonly codes: Uint16Array;
  readonly parts: Float64Array;
}

/** A map of the whole Earth, ready to be asked. */
export class Charted {
  readonly chart: Chart;
  /** Every number that there is on it. */
  readonly codes: ReadonlySet<number>;
  readonly #at: Uint16Array;
  readonly #wide: number;
  readonly #tall: number;

  constructor(chart: Chart) {
    this.chart = chart;
    [this.#wide, this.#tall] = [Math.round(360 / chart.cell), Math.round(180 / chart.cell)];
    this.#at = new Uint16Array(this.#wide * this.#tall);
    const codes = new Set<number>();
    chart.rows.forEach((row, y) => {
      let x = 0;
      for (let i = 0; i < row.length; i += 2) {
        const [code, many] = [row[i]!, row[i + 1]!];
        this.#at.fill(code, y * this.#wide + x, y * this.#wide + x + many);
        codes.add(code);
        x += many;
      }
      if (x !== this.#wide) throw new Error(`Row ${y} of the map ${chart.name} has ${x} cells`);
    });
    if (chart.rows.length !== this.#tall)
      throw new Error(`The map ${chart.name} has ${chart.rows.length} rows`);
    this.codes = codes;
  }

  /** What is round a spot. It goes over from the middle of one cell to the middle of the next. */
  near(p: Vec, out: Near): void {
    const [lon, lat] = toLonLat(p);
    const [wide, tall] = [this.#wide, this.#tall];
    const x = (lon + 180) / this.chart.cell - 0.5;
    const y = (90 - lat) / this.chart.cell - 0.5;
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [x - i, y - j];
    for (let k = 0; k < 4; k++) {
      const [a, b] = [k & 1, k >> 1];
      const row = Math.min(tall - 1, Math.max(0, j + b));
      out.codes[k] = this.#at[row * wide + ((((i + a) % wide) + wide) % wide)]!;
      out.parts[k] = (a ? u : 1 - u) * (b ? v : 1 - v);
    }
  }

  /** The numbers of all cells that a round piece of ground may touch. `reach` is in radians. */
  around(p: Vec, reach: number): ReadonlySet<number> {
    const { cell } = this.chart;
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
        out.add(this.#at[y * wide + (((x % wide) + wide) % wide)]!);
    }
    return out;
  }
}
