import type { Ago } from '../time/ago.ts';
import { rowsOf, type Turn } from './turn.ts';

/** A turning at each of some moments, the youngest first. */
export interface Track {
  readonly at: readonly Ago[];
  readonly turn: readonly Turn[];
}

/**
 * Many things that ride on a globe, each with turnings of its own, and where all of them have got to at a moment. It is worked
 * out in lists that are used again, because hundreds of plates move in every picture.
 */
export class Motion {
  readonly count: number;
  /** For each of them, the turning that has been reached, as three rows of three. */
  readonly rows: readonly Float64Array[];
  readonly #starts: Int32Array;
  readonly #at: Float64Array;
  readonly #turn: Float64Array;
  /** The key each was last between. Time mostly moves a little at a time, so that is where to look first. */
  readonly #near: Int32Array;
  #ago = Number.NaN;

  constructor(tracks: readonly Track[]) {
    this.count = tracks.length;
    const keys = tracks.reduce((sum, { at }) => sum + at.length, 0);
    const all = new Float64Array(this.count * 9);
    this.rows = tracks.map((_, i) => all.subarray(i * 9, i * 9 + 9));
    this.#starts = new Int32Array(this.count + 1);
    this.#near = new Int32Array(this.count);
    this.#at = new Float64Array(keys);
    this.#turn = new Float64Array(keys * 4);
    let k = 0;
    tracks.forEach(({ at, turn }, i) => {
      if (at.length === 0 || at.length !== turn.length) throw new Error('Every moment needs a turning.');
      this.#starts[i] = k;
      this.#near[i] = k;
      for (let j = 0; j < at.length; j++, k++) {
        const q = turn[j]!;
        const last = j > 0 ? this.#turn.subarray(k * 4 - 4, k * 4) : undefined;
        // a turning and its negative are the same turning, and the way to the nearer of the two is the short one
        const near = !last || last[0]! * q[0] + last[1]! * q[1] + last[2]! * q[2] + last[3]! * q[3] >= 0;
        const length = Math.hypot(...q) * (near ? 1 : -1);
        this.#at[k] = at[j]!;
        for (let c = 0; c < 4; c++) this.#turn[k * 4 + c] = q[c]! / length;
        if (j > 0 && at[j]! <= at[j - 1]!) throw new Error('The moments of a track go from young to old.');
      }
    });
    this.#starts[this.count] = k;
    this.pose(0);
  }

  /** Bring all of them to where they were at a moment. Beyond its last key each stays as it is there. */
  pose(ago: Ago): this {
    if (ago === this.#ago) return this;
    this.#ago = ago;
    const at = this.#at;
    const turn = this.#turn;
    for (let i = 0; i < this.count; i++) {
      const first = this.#starts[i]!;
      const last = this.#starts[i + 1]! - 1;
      let a = this.#near[i]!;
      while (a > first && at[a]! > ago) a--;
      while (a < last - 1 && at[a + 1]! <= ago) a++;
      this.#near[i] = a;
      const b = Math.min(a + 1, last);
      const width = at[b]! - at[a]!;
      const u = width > 0 ? Math.min(1, Math.max(0, (ago - at[a]!) / width)) : 0;
      const p = a * 4;
      const q = b * 4;
      // the keys are close together, so an even mix that is brought back to length one is as good as a true arc
      let x = turn[p]! + (turn[q]! - turn[p]!) * u;
      let y = turn[p + 1]! + (turn[q + 1]! - turn[p + 1]!) * u;
      let z = turn[p + 2]! + (turn[q + 2]! - turn[p + 2]!) * u;
      let w = turn[p + 3]! + (turn[q + 3]! - turn[p + 3]!) * u;
      const length = Math.sqrt(x * x + y * y + z * z + w * w) || 1;
      x /= length;
      y /= length;
      z /= length;
      w /= length;
      this.#rows(x, y, z, w, this.rows[i]!);
    }
    return this;
  }

  #rows(x: number, y: number, z: number, w: number, to: Float64Array): void {
    this.#one[0] = x;
    this.#one[1] = y;
    this.#one[2] = z;
    this.#one[3] = w;
    rowsOf(this.#one, to);
  }
  readonly #one: [number, number, number, number] = [0, 0, 0, 1];
}
