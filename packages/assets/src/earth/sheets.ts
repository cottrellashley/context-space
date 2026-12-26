import { type Ago, type Depths, ease, Level, meshOf, mix, type Rings } from '@hkp/engine';
import type { Amounts } from './amounts.ts';

const MESH = meshOf(64);
/** The record of the ice goes back this far. */
const RECORD = 80_000;
/** What was left after this is the ice of today, which is drawn from a finer outline. */
const TODAY = 2_500;
/** From when the ice was at its widest to when it had gone. The sea rose all the while. */
const WIDEST = 20_000;

/**
 * The great sheets of ice that came and went in the north. For the last eighty thousand years it is known how far they reached.
 * Before that only how much ice there was is known, from how far the sea had fallen, so the sheets are drawn as they were in the
 * last thaw when the sea stood as high.
 */
export class Sheets {
  readonly level = new Level(MESH);
  readonly #values = new Float32Array(MESH.size);
  #last: readonly unknown[] = [];

  /** Their outlines at a moment, or nothing when there are none. */
  at(depths: Depths, amounts: Amounts, ago: Ago): Rings | undefined {
    if (ago < TODAY || ago > 3.2e6) return undefined;
    const known = 1 - ease(ago, RECORD - 1e4, RECORD);
    const like = this.#like(amounts);
    if (known <= 0 && like <= TODAY) return undefined;
    if (this.#last[0] !== depths || this.#last[1] !== ago || this.#last[2] !== like) {
      this.#last = [depths, ago, like];
      this.#values.fill(0);
      this.#add(depths, Math.min(ago, RECORD), known);
      this.#add(depths, like, 1 - known);
      this.level.trace(this.#values, 0);
    }
    return this.level.rings;
  }

  /** The moment of the last thaw at which the sea stood as high as it does now. */
  #like(amounts: Amounts): Ago {
    const { sea } = amounts;
    let young = TODAY;
    let old = WIDEST;
    if (sea >= amounts.at('seaLevel', young, 0)) return young;
    if (sea <= amounts.at('seaLevel', old, -130)) return old;
    for (let i = 0; i < 24; i++) {
      const middle = (young + old) / 2;
      if (amounts.at('seaLevel', middle, 0) > sea) young = middle;
      else old = middle;
    }
    return (young + old) / 2;
  }

  /** Add how far inside the ice every place is at a moment of the record, or some of it. */
  #add(depths: Depths, ago: Ago, much: number): void {
    if (much <= 0) return;
    const { at } = depths;
    let i = 0;
    while (i < at.length - 2 && at[i + 1]! <= ago) i++;
    const u = (ago - at[i]!) / (at[i + 1]! - at[i]!);
    const [a, b] = [this.#over(depths, i), this.#over(depths, i + 1)];
    const values = this.#values;
    for (let p = 0; p < values.length; p++)
      values[p]! += much * mix(a ? a[p]! : depths.least, b ? b[p]! : depths.least, u);
  }

  #over(depths: Depths, i: number): Float32Array | undefined {
    return depths.at[i]! <= TODAY ? undefined : depths.over(MESH, i);
  }
}
