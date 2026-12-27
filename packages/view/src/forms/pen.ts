import { GRAIN, type Grains, type Mat, turned, type Vec, type Wash } from '@hkp/solid';

/** A way on the page as a way in the thing, which has been turned: for what always faces the reader. */
export const facing = (turn: Mat, v: Vec): Vec =>
  turned([turn[0], turn[3], turn[6], turn[1], turn[4], turn[7], turn[2], turn[5], turn[8]], v);

/** Fine lines, written one by one. What is written is kept until the next picture begins. */
export class Pen {
  readonly #to: Float32Array;
  #n = 0;
  constructor(most: number) {
    this.#to = new Float32Array(most * GRAIN);
  }
  begin(): this {
    this.#n = 0;
    return this;
  }
  /** From one place to another, as dark as a number from 0 to 1. */
  line(a: Vec, b: Vec, dark: number): void {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
    const l = Math.hypot(d[0], d[1], d[2]) || 1e-9;
    const [i, g] = [this.#n * GRAIN, this.#to];
    if (i >= g.length) return;
    this.#n++;
    g[i] = (a[0] + b[0]) / 2;
    g[i + 1] = (a[1] + b[1]) / 2;
    g[i + 2] = (a[2] + b[2]) / 2;
    g[i + 3] = d[0] / l;
    g[i + 4] = d[1] / l;
    g[i + 5] = d[2] / l;
    g[i + 6] = l / 2;
    g[i + 7] = dark;
  }
  piece(wash: Wash, width: number): Grains {
    return { grains: this.#to, count: this.#n, wash, width };
  }
}
