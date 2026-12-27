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

/** So many seconds of watching are enough for all that is known of a view, however much that is. */
const WATCH = 200;
/** What goes by in so many seconds is what a picture is about. An event is in sight for a good part of it. */
export const BREATH = 2.5;
/**
 * How sharply time comes in to a change and leaves it again: the part of the way that is left, or that has been gone, which
 * goes by in a second. In to what it waits for it comes faster, and away from that more slowly, because it is what has just
 * happened that is looked at.
 */
const RUSH = 3;
const BRAKE = 5;
const LEAVE = 1.5;

/**
 * How much changes in a view, as one rising line: the changes there have been up to each date. From that comes how fast
 * time should go by there.
 *
 * 1 is as much change as a person can take in within a second. That is one great event, or several small ones.
 */
/** How fast time goes by at each date of a view, and the dates between which that is known to be even. */
export interface Clock {
  readonly speed: (year: number) => number;
  readonly dates: readonly number[];
}
export class Change {
  /** The dates at which something begins or is over, in order. */
  readonly #dates: Float64Array;
  /** The changes up to each of the dates. Between two of them the line is straight. */
  readonly #up: Float64Array;
  readonly total: number;
  /** The dates that are waited for, and how slowly time has to go there. */
  readonly #waits: Float64Array;
  readonly #least: Float64Array;
  /** How many changes there are in the time on both sides of a date that goes by in so many seconds. */
  readonly #part: number;

  /**
   * Takes changes as three numbers each: when it begins, when it is over, and how much it is. `waits` are two numbers each:
   * a date that should not be run past, and the years in a second at which what happens then can still be seen.
   */
  constructor(parts: readonly number[] | Float64Array, waits: readonly number[] = []) {
    const n = Math.floor(parts.length / 3);
    const turns = new Float64Array(n * 2);
    for (let i = 0; i < n; i++) {
      turns[i * 2] = parts[i * 3]!;
      turns[i * 2 + 1] = parts[i * 3 + 1]!;
    }
    this.#dates = turns.sort();
    const slopes = new Float64Array(n * 2);
    for (let i = 0; i < n; i++) {
      const slope = parts[i * 3 + 2]! / (parts[i * 3 + 1]! - parts[i * 3]!);
      slopes[last(this.#dates, parts[i * 3]!)]! += slope;
      slopes[last(this.#dates, parts[i * 3 + 1]!)]! -= slope;
    }
    this.#up = new Float64Array(n * 2);
    let slope = 0;
    for (let i = 1; i < n * 2; i++) {
      slope += slopes[i - 1]!;
      this.#up[i] = this.#up[i - 1]! + slope * (this.#dates[i]! - this.#dates[i - 1]!);
    }
    this.total = this.#up.at(-1) ?? 0;
    const each = Math.max(1, this.total / WATCH);
    this.#part = Math.min((2 * each) / RUSH, this.total * (1 - 1e-6));
    const kept = needed(waits);
    this.#waits = Float64Array.from(kept, (w) => w[0]);
    this.#least = Float64Array.from(kept, (w) => w[1]);
  }

  /** The fastest with which nothing is run past. It grows with the time to the nearest date that is waited for. */
  #wait(year: number): number {
    const i = last(this.#waits, year);
    const been = i < 0 ? Infinity : this.#least[i]! + (year - this.#waits[i]!) * LEAVE;
    const comes =
      i + 1 < this.#waits.length ? this.#least[i + 1]! + (this.#waits[i + 1]! - year) * BRAKE : Infinity;
    return Math.min(been, comes);
  }

  /** How much has changed up to a date. */
  upTo(year: number): number {
    const i = last(this.#dates, year);
    if (i < 0) return 0;
    const next = this.#dates[i + 1];
    if (next === undefined) return this.total;
    const u = (year - this.#dates[i]!) / (next - this.#dates[i]!);
    return this.#up[i]! + (this.#up[i + 1]! - this.#up[i]!) * u;
  }
  /** How much is changing at a date, in changes each year. */
  perYear(year: number): number {
    const i = last(this.#dates, year);
    const next = this.#dates[i + 1];
    if (i < 0 || next === undefined || next === this.#dates[i]) return 0;
    return (this.#up[i + 1]! - this.#up[i]!) / (next - this.#dates[i]!);
  }

  /**
   * How many years go by in a second here, so that a person can take in what changes. That is a change in each second, or
   * more where all of them together would take too long to watch. Time comes in to a change and leaves it by equal shares, so
   * it cannot jump, whatever the records are.
   */
  speed(year: number): number {
    const wait = this.#wait(year);
    return this.total ? Math.min(wait, this.#around(year) * RUSH) : wait;
  }
  /** For how long a time the view is about at a date: what goes by in a breath. */
  stretch(year: number): number {
    return this.speed(year) * BREATH;
  }
  /**
   * The speed for a clock, which asks for thousands of dates in every picture. It is worked out once, at dates that lie
   * closer together where more happens, and read off between them. That is right to within a tenth, and it cannot jump
   * either.
   */
  clock(): Clock {
    this.#clock ??= this.#wind();
    return this.#clock;
  }
  #clock: Clock | undefined;
  #wind(): Clock {
    if (!this.total) return { speed: (year) => this.#wait(year), dates: [...this.#waits] };
    const [first, end] = [this.#dates[0]!, this.#dates.at(-1)!];
    const years = [first];
    const found = [this.#around(first)];
    while (years.at(-1)! < end) {
      const [year, is] = [years.at(-1)!, found.at(-1)!];
      const next = Math.min(end, year + is / 5);
      years.push(next);
      // going so far further cannot have altered it by more
      found.push(this.#around(next, is + (next - year), 0.01));
    }
    const dates = Float64Array.from(years);
    const around = (year: number): number => {
      const i = last(dates, year);
      // outside of all that is known, it is that much further away
      if (i < 0) return found[0]! + first - year;
      if (i === dates.length - 1) return found[i]! + year - end;
      const u = (year - dates[i]!) / (dates[i + 1]! - dates[i]!);
      return found[i]! + (found[i + 1]! - found[i]!) * u;
    };
    return {
      speed: (year) => Math.min(around(year) * RUSH, this.#wait(year)),
      dates: [...years, ...this.#waits],
    };
  }
  /** How far one has to look on both sides of a date to find so much change. It is looked for from a first guess on. */
  #around(year: number, high = 1, fine = 1e-6): number {
    const within = (h: number): number => this.upTo(year + h) - this.upTo(year - h);
    while (within(high) < this.#part) high *= 2;
    let low = high / 2;
    // nothing is told apart that is closer together than a minute
    while (low > 1e-6 && within(low) >= this.#part) [low, high] = [low / 2, low];
    while (high - low > high * fine) {
      const mid = (low + high) / 2;
      if (within(mid) < this.#part) low = mid;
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
  for (const slope of [LEAVE, BRAKE]) {
    let [date, least] = [0, Infinity];
    list = list.filter(([d, l]) => {
      least += Math.abs(d - date) * slope;
      date = d;
      if (l >= least) return false;
      least = l;
      return true;
    });
    list.reverse();
  }
  return list;
}
