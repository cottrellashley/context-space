/** The place of the last date in a sorted list that is not after this one, or -1. */
function last(dates: Float64Array, at: number): number {
  let [low, high] = [-1, dates.length - 1];
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (dates[mid]! <= at) low = mid;
    else high = mid - 1;
  }
  return low;
}

/**
 * How much changes in a view, as one rising line: the changes there have been up to each date. It knows nothing of clocks.
 *
 * 1 is as much change as a person can take in at a time. That is one great event, or several small ones.
 */
export class Change {
  readonly #dates: Float64Array;
  /** The changes up to each of the dates. Between two of them the line is straight. */
  readonly #up: Float64Array;
  readonly total: number;

  /** Takes changes as three numbers each: when it begins, when it is over, and how much it is. */
  constructor(parts: readonly number[] | Float64Array) {
    const n = Math.floor(parts.length / 3);
    const turns = new Float64Array(n * 2);
    for (let i = 0; i < n; i++) {
      turns[i * 2] = parts[i * 3]!;
      turns[i * 2 + 1] = parts[i * 3 + 1]!;
    }
    this.#dates = turns.sort().filter((d, i) => i === 0 || d !== turns[i - 1]);
    const bend = new Float64Array(this.#dates.length);
    for (let i = 0; i < n; i++) {
      const [from, to, much] = [parts[i * 3]!, parts[i * 3 + 1]!, parts[i * 3 + 2]!];
      bend[last(this.#dates, from)]! += much / (to - from);
      bend[last(this.#dates, to)]! -= much / (to - from);
    }
    this.#up = new Float64Array(this.#dates.length);
    let slope = 0;
    for (let i = 1; i < this.#dates.length; i++) {
      slope = Math.max(0, slope + bend[i - 1]!);
      this.#up[i] = this.#up[i - 1]! + slope * (this.#dates[i]! - this.#dates[i - 1]!);
    }
    this.total = this.#up.at(-1) ?? 0;
  }

  /** How much has changed up to a date. */
  upTo(year: number): number {
    const i = last(this.#dates, year);
    if (i < 0) return 0;
    if (i === this.#dates.length - 1) return this.total;
    const [a, b] = [this.#dates[i]!, this.#dates[i + 1]!];
    return this.#up[i]! + ((this.#up[i + 1]! - this.#up[i]!) * (year - a)) / (b - a);
  }

  /** Changes in a year, at a date. */
  perYear(year: number): number {
    const i = last(this.#dates, year);
    if (i < 0 || i === this.#dates.length - 1) return 0;
    return (this.#up[i + 1]! - this.#up[i]!) / (this.#dates[i + 1]! - this.#dates[i]!);
  }

  /**
   * How far on either side of a date one has to look before there is as much change as a person can take in at a time.
   *
   * Going a year further can never alter this by more than a year, whatever the changes are, because what was found from
   * the old date is found from the new one by looking one year further. So a speed that is made from it cannot jump. Each
   * change only adds to a crowd, so a great number of them slows time and never stops it.
   *
   * Where there is less than that in all, it is how far one has to look to have seen everything, and longer the less it is.
   */
  stretch(year: number, much = 1): number {
    if (!this.total) return Infinity;
    const all = this.total * (1 - 1e-6);
    return all < much ? (this.#around(year, all) * much) / all : this.#around(year, much);
  }
  #around(year: number, much: number): number {
    const within = (h: number): number => this.upTo(year + h) - this.upTo(year - h);
    let high = Math.max(1e-6, Math.abs(year) * 1e-12);
    while (within(high) < much) high *= 4;
    let low = high / 4;
    if (within(low) >= much) return low;
    for (let k = 0; k < 30 && high - low > high * 1e-6; k++) {
      const mid = (low + high) / 2;
      if (within(mid) < much) low = mid;
      else high = mid;
    }
    return high;
  }
}
