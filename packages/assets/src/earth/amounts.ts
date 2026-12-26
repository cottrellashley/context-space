import { type Ago, type Amount, ease } from '@hkp/engine';

/** What is known of the Earth in numbers, for the stretch of time that a picture stands for. */
export class Amounts {
  #all: Readonly<Record<string, Amount>> | undefined;
  #young: Ago = 0;
  #old: Ago = 0;

  set(all: Readonly<Record<string, Amount>> | undefined, span: readonly [younger: Ago, older: Ago]): this {
    this.#all = all;
    this.#young = span[0];
    this.#old = span[1];
    return this;
  }

  /** One of them, or what is given while the numbers have not arrived. */
  of(name: string, otherwise: number): number {
    return this.#all?.[name]?.line.over(this.#young, this.#old) ?? otherwise;
  }

  /** One of them at a single moment. */
  at(name: string, ago: Ago, otherwise: number): number {
    return this.#all?.[name]?.line.at(ago) ?? otherwise;
  }

  /**
   * How high the sea stands, in metres above today's. Before eight hundred thousand years ago the curve is only a mean, and
   * the ice is known to have come and gone every forty-one thousand years, so that beat is put back in.
   */
  get sea(): number {
    const [a, b] = [this.#young, this.#old];
    const middle = (a + b) / 2;
    const high = 38 * ease(middle, 7.8e5, 1.05e6) * (1 - ease(middle, 1.6e6, 3e6));
    if (high <= 0) return this.of('seaLevel', 0);
    const beat = (2 * Math.PI) / 4.1e4;
    // the mean of a wave over a stretch: over a long one there is nothing left of it
    const wave =
      b - a < 100 ? Math.cos(beat * middle) : (Math.sin(beat * b) - Math.sin(beat * a)) / (beat * (b - a));
    return this.of('seaLevel', 0) + high * wave;
  }
}
