/** One number for each cell of a map of the whole Earth, going over smoothly from the middle of one to the next. */
export class Smooth {
  readonly #of: ArrayLike<number>;
  readonly #cell: number;
  readonly #wide: number;
  readonly #tall: number;
  constructor(cell: number, of: ArrayLike<number>) {
    [this.#cell, this.#of] = [cell, of];
    [this.#wide, this.#tall] = [Math.round(360 / cell), Math.round(180 / cell)];
    if (of.length !== this.#wide * this.#tall) throw new Error(`A map with ${of.length} cells of ${cell}`);
  }
  at(lon: number, lat: number): number {
    const wide = this.#wide;
    const x = (lon + 180) / this.#cell;
    const y = (90 - lat) / this.#cell;
    const i = Math.floor(x);
    const j = Math.floor(y);
    const u = x - i - 0.5;
    const v = y - j - 0.5;
    const [a, b, c] = [0.5 * (0.5 - u) ** 2, 0.75 - u * u, 0.5 * (0.5 + u) ** 2];
    const row = (n: number): number => {
      const k = Math.min(this.#tall - 1, Math.max(0, n)) * wide;
      const o = this.#of;
      return (
        a * o[k + ((i - 1 + wide) % wide)]! + b * o[k + ((i + wide) % wide)]! + c * o[k + ((i + 1) % wide)]!
      );
    };
    return 0.5 * (0.5 - v) ** 2 * row(j - 1) + (0.75 - v * v) * row(j) + 0.5 * (0.5 + v) ** 2 * row(j + 1);
  }
}
