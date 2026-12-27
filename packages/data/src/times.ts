import { DAY, DAYS, type Moment, momentAt, SECONDS } from '@hkp/contract';

/** Many moments, one after the other: the day of each, and the seconds into it. */
export interface Moments {
  readonly day: Float64Array;
  readonly second: Float64Array;
}
export const manyMoments = (length: number): Moments => ({
  ...{ day: new Float64Array(length), second: new Float64Array(length) },
});
export const momentsOf = (list: readonly Moment[]): Moments => ({
  day: Float64Array.from(list, (m) => m.day),
  second: Float64Array.from(list, (m) => m.second),
});
export const momentIn = ({ day, second }: Moments, i: number): Moment => ({
  ...{ day: day[i]!, second: second[i]! },
});

/** The beginning of what was always there. */
export const EVER: Moment = { day: Number.NEGATIVE_INFINITY, second: 0 };

/**
 * A moment as it stands in a file: the number of its day, or the day and the seconds into it, and `null` where an end is
 * open. Days are counted from 1 January 2000, as in the contract.
 */
export type Written = number | readonly [day: number, second: number] | null;
export const written = ({ day, second }: Moment): Written =>
  Number.isFinite(day) ? (second ? [day, second] : day) : null;
/** The way back. `open` says which end it is, because an end that is open lies on one side or on the other. */
export function unwritten(w: Written | undefined, open: -1 | 1): Moment {
  if (w == null) return { day: open * Number.POSITIVE_INFINITY, second: 0 };
  return typeof w === 'number' ? { day: w, second: 0 } : { day: w[0], second: w[1] };
}

/**
 * How many seconds a moment comes after the start of a day. Every tile counts from a day of its own. The same moment
 * always gives the same number, and a later one never a smaller, so one thing ends exactly where the next begins.
 */
export const secondsFrom = (day: number, m: Moment): number => (m.day - day) * DAY + m.second;

/**
 * How many years a moment comes after the start of the year 2000, for boxes, which only have to be large enough. A later
 * moment never gives a smaller number.
 */
export const yearsFrom2000 = (m: Moment): number => (m.day + m.second / DAY) / DAYS;
/** The day on which so many years after 2000 are over, or the day after it for the end of something. */
export function dayAfter2000(years: number, end: boolean): Moment {
  const days = years * DAYS;
  return momentAt(end ? Math.ceil(days) : Math.floor(days));
}

/**
 * Whether something that is there from `since` to `until` is met at a date, or within so many years of it. All are counted
 * in seconds from the same day. This follows `isMet` of the contract, for numbers that lie in columns.
 */
export function isNear(since: number, until: number, date: number, years = 0): boolean {
  const [a, b, half] = [since - date, until - date, years * SECONDS];
  if (a === b) return a >= -half && (a < half || a === 0);
  return half > 0 ? a < half && b > -half : a <= 0 && b > 0;
}
