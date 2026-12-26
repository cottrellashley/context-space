import type { Layer } from '@hkp/engine';

/** So many pictures are remembered. */
const KEPT = 60;

/**
 * How long the pictures take. It is two layers without a canvas, one laid under the drawings and one over them, so what
 * passes between the two is the time the drawings took.
 */
export class Stopwatch {
  readonly under: Layer<'none'>;
  readonly over: Layer<'none'>;
  readonly #spent: number[] = [];
  readonly #ends: number[] = [];

  constructor() {
    let began = 0;
    this.under = {
      name: 'stopwatch-under',
      kind: 'none',
      draw() {
        began = performance.now();
        return false;
      },
    };
    this.over = {
      name: 'stopwatch-over',
      kind: 'none',
      draw: () => {
        const now = performance.now();
        this.#spent.push(now - began);
        this.#ends.push(now);
        if (this.#spent.length > KEPT) this.#spent.shift();
        if (this.#ends.length > 2 * KEPT) this.#ends.shift();
        return false;
      },
    };
  }

  /** The middle one of the last times, and the longest, in milliseconds. */
  get spent(): { readonly usual: number; readonly longest: number } {
    const all = [...this.#spent].sort((a, b) => a - b);
    return { usual: all[Math.floor(all.length / 2)] ?? 0, longest: all.at(-1) ?? 0 };
  }

  /** How many pictures there were in the last second. */
  get aSecond(): number {
    const now = performance.now();
    return this.#ends.filter((end) => now - end < 1000).length;
  }
}
