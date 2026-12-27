import { stretchOf, yearFrom, yearOf, years } from '@hkp/contract';

/** A date as somebody wrote it: the stretch that it lies in, and whether it says more than that. */
export interface Rough {
  readonly from: number;
  readonly to: number;
  /** `false` when it was at some moment of that stretch, and nobody knows at which. */
  readonly sure: boolean;
  /** What was written, where a plain date would say more than is known, or something else. */
  readonly words?: string;
}

const plain = (text: string | number): readonly [number, number] => {
  const [a, b] = stretchOf(text);
  return [yearOf(a), yearOf(b)];
};

/** The number of a day in the calendar of Julius Caesar, as astronomers count days. */
function dayOfJulian(year: number, month: number, day: number): number {
  const late = month < 3 ? 1 : 0;
  const [y, m] = [year + 4800 - late, month + 12 * late - 3];
  return day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32_083;
}
/** The date in our calendar of a day that astronomers have given a number. */
function dateOfDay(n: number): readonly [year: number, month: number, day: number] {
  const a = n + 32_044;
  const b = Math.floor((4 * a + 3) / 146_097);
  const c = a - Math.floor((146_097 * b) / 4);
  const d = Math.floor((4 * c + 3) / 1461);
  const e = c - Math.floor((1461 * d) / 4);
  const m = Math.floor((5 * e + 2) / 153);
  const month = m + 3 - 12 * Math.floor(m / 10);
  return [100 * b + d - 4800 + Math.floor(m / 10), month, e - Math.floor((153 * m + 2) / 5) + 1];
}

/**
 * Reads a date that may be known only roughly: `between 1810 and 1842`, `about 1660`, `1840s`, `17th century`,
 * `by 1842`, `after 1842`. A date with `Julian` after it is one of the old calendar.
 *
 * `by` says since when it was there at the latest. That it was not there before is not known, and the words say so.
 * How far `about` can be off is not for a program to guess, so the recipe has to say it.
 */
export function roughly(text: string | number, within?: string): Rough {
  if (typeof text === 'number') {
    const whole = Number.isInteger(text);
    return { from: text, to: whole ? text + 1 : text, sure: true };
  }
  const words = text.trim();
  let m = /^between\s+(.+?)\s+and\s+(.+)$/i.exec(words);
  if (m) return { from: plain(m[1]!)[0], to: plain(m[2]!)[1], sure: false, words };
  m = /^(?:about|around|circa|ca\.?|c\.?)\s+(.+)$/i.exec(words) ?? /^(.+?)\s*[~?]$/.exec(words);
  if (m) {
    if (!within) throw new Error(`"${words}" does not say how far off it can be. Say it under "when.within"`);
    const [[from, to], off] = [plain(m[1]!), years(within)];
    return { from: from - off, to: to + off, sure: false, words };
  }
  m = /^(-?\d{1,3})0s$/.exec(words);
  if (m) return { from: Number(m[1]) * 10, to: Number(m[1]) * 10 + 10, sure: false, words };
  m = /^(\d{1,2})(?:st|nd|rd|th)\s+century(\s+bce?)?$/i.exec(words);
  if (m) {
    const n = Number(m[1]);
    const from = m[2] ? 1 - n * 100 : (n - 1) * 100 + 1;
    return { from, to: from + 100, sure: false, words };
  }
  m = /^(?:by|before|after)\s+(.+)$/i.exec(words);
  if (m) {
    const [from, to] = plain(m[1]!);
    return { from, to, sure: true, words };
  }
  m = /^(-?\d{1,6})-(\d{2})-(\d{2})\s*\(?julian\)?$/i.exec(words);
  if (m) {
    const [year, month, day] = dateOfDay(dayOfJulian(Number(m[1]), Number(m[2]), Number(m[3])));
    const from = yearFrom(year, month, day);
    return { from, to: yearFrom(year, month, day, 24), sure: true, words };
  }
  const [from, to] = plain(words);
  return { from, to, sure: true };
}

/** A thing in time: from when to when it may have been there, and from when to when it was there for certain. */
export interface Stay {
  readonly from: number;
  readonly to: number;
  readonly surely: readonly [from: number, to: number];
  readonly words?: string;
}

const always = (text: string | number | undefined): boolean => text === '*';

/** Puts a beginning and an end together. `*` is an end that is open. Gives nothing if they cannot be read. */
export function stay(
  from: string | number | undefined,
  to?: string | number,
  within?: string,
): Stay | undefined {
  if (from === undefined) return undefined;
  try {
    const open = { from: -Infinity, to: Infinity, sure: true };
    const a: Rough = always(from) ? open : roughly(from, within);
    const b: Rough = to === undefined ? a : always(to) ? open : roughly(to, within);
    if (!(b.to >= a.from)) return undefined;
    const words = to === undefined ? a.words : (a.words ?? b.words) && `${from} to ${to}`;
    return {
      ...{ from: a.from, to: b.to },
      surely: [a.sure ? a.from : a.to, b.sure ? b.to : b.from],
      ...(words && { words }),
    };
  } catch (e) {
    if (/when\.within/.test((e as Error).message)) throw e;
    return undefined;
  }
}
