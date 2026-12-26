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
  /** The dates that are waited for, and how slowly time has to go there. */
  readonly #waits: Float64Array;
  readonly #least: Float64Array;

  /**
   * Takes changes as three numbers each: when it begins, when it is over, and how much it is. `waits` are two numbers each:
   * a date that should not be run past, and the longest stretch in which what happens then can still be seen.
   */
  constructor(parts: readonly number[] | Float64Array, waits: readonly number[] = []) {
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
    const kept = needed(waits);
    this.#waits = Float64Array.from(kept, (w) => w[0]);
    this.#least = Float64Array.from(kept, (w) => w[1]);
  }

  /** The longest stretch with which nothing is run past. It grows with the time to the nearest date that is waited for. */
  #wait(year: number): number {
    const i = last(this.#waits, year);
    const before = i < 0 ? Infinity : this.#least[i]! + year - this.#waits[i]!;
    const after = i + 1 < this.#waits.length ? this.#least[i + 1]! + this.#waits[i + 1]! - year : Infinity;
    return Math.min(before, after);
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
   * Where hardly anything happens, what does happen is waited for all the same.
   */
  stretch(year: number, much = 1): number {
    const wait = this.#wait(year);
    if (!this.total) return wait;
    const all = this.total * (1 - 1e-6);
    return Math.min(wait, all < much ? (this.#around(year, all) * much) / all : this.#around(year, much));
  }
  /**
   * The same for a clock, which asks for thousands of dates in every picture. It is worked out once, at dates that lie
   * closer together where more happens, and read off between them. That is right to within a tenth, and it cannot jump
   * either.
   */
  along(much = 1): (year: number) => number {
    if (!this.total) return (year) => this.#wait(year);
    const all = Math.min(much, this.total * (1 - 1e-6));
    const [first, end] = [this.#dates[0]!, this.#dates.at(-1)!];
    const years = [first];
    const found = [this.#around(first, all)];
    while (years.at(-1)! < end) {
      const [year, is] = [years.at(-1)!, found.at(-1)!];
      const next = Math.min(end, year + is / 5);
      // going so far further cannot have altered it by more
      let [low, high] = [is - (next - year), is + (next - year)];
      while (high - low > high * 0.01) {
        const mid = (low + high) / 2;
        if (this.upTo(next + mid) - this.upTo(next - mid) < all) low = mid;
        else high = mid;
      }
      years.push(next);
      found.push((low + high) / 2);
    }
    const dates = Float64Array.from(years);
    const crowd = (year: number): number => {
      const i = last(dates, year);
      // outside of all that is known, it is that much further away
      if (i < 0) return found[0]! + first - year;
      if (i === dates.length - 1) return found[i]! + year - end;
      const u = (year - dates[i]!) / (dates[i + 1]! - dates[i]!);
      return found[i]! + (found[i + 1]! - found[i]!) * u;
    };
    return (year) => Math.min((crowd(year) * much) / all, this.#wait(year));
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

/** Those of a list of dates that make a difference. A date is not needed if waiting for another one is enough for it. */
function needed(waits: readonly number[]): [date: number, least: number][] {
  let list: [number, number][] = [];
  for (let i = 0; i < waits.length; i += 2) list.push([waits[i]!, waits[i + 1]!]);
  list.sort((a, b) => a[0] - b[0]);
  // once forwards and once backwards, so that each is held against those on both sides
  for (let k = 0; k < 2; k++) {
    let [date, least] = [0, Infinity];
    list = list.filter(([d, l]) => {
      least += Math.abs(d - date);
      date = d;
      if (l >= least) return false;
      least = l;
      return true;
    });
    list.reverse();
  }
  return list;
}
