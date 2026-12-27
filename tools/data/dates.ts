import { stretchOf, yearFrom, yearOf, years } from '@hkp/contract';

/** A date as somebody wrote it: the stretch that it lies in, and whether it says more than that. */
export interface Rough {
  readonly from: number;
  readonly to: number;
  /** `false` when it was at some moment of that stretch, and nobody knows at which. An end that nobody told is infinite. */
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
 * `before 1842`, `by 1842`, `after 1842`. A date with `Julian` after it is one of the old calendar.
 *
 * `before 1842` ends where 1842 begins, `by 1842` ends with 1842, and `after 1842` begins when 1842 is over. Their other
 * end is infinite here, because they do not tell it. How far off `about` can be is not told either, and it is not for a
 * program to guess, so the recipe has to say it.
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
    if (!within) throw new Untold(words);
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
  m = /^(by|before|after)\s+(.+)$/i.exec(words);
  if (m) {
    const [way, [from, to]] = [m[1]!.toLowerCase(), plain(m[2]!)];
    if (way === 'after') return { from: to, to: Infinity, sure: false, words };
    return { from: -Infinity, to: way === 'by' ? to : from, sure: false, words };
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

/** A date does not say how far off it can be, and nothing else does. The recipe has to. */
class Untold extends Error {
  constructor(words: string) {
    super(`"${words}" does not say how far off it can be. Say it under "when.within"`);
  }
}

/** A thing in time: from when to when it may have been there, and from when to when it was there for certain. */
export interface Stay {
  readonly from: number;
  readonly to: number;
  readonly surely: readonly [from: number, to: number];
  readonly words?: string;
}

const always = (text: string | number | undefined): boolean => text === '*';

/**
 * Gives a rough date the end that it does not tell. That is where the thing itself begins or ends, if that is known.
 * Otherwise the recipe has to say how far to go.
 */
function bounded(date: Rough, first: number, last: number, within?: string): Rough {
  if (date.sure) return date;
  const off = (): number => {
    if (!within) throw new Untold(date.words!);
    return years(within);
  };
  const from = date.from > -Infinity ? date.from : first > -Infinity ? first : date.to - off();
  const to = date.to < Infinity ? date.to : last < Infinity ? last : date.from + off();
  return { ...date, from, to };
}

/**
 * Puts a beginning and an end together. `*` is an end that is open. Gives nothing if they cannot be read, or cannot both
 * be true.
 *
 * A thing does not end before it begins. So `1800` to `before 1842` ended in those 42 years, and `after 1800` to `1842`
 * began in them.
 */
export function stay(
  from: string | number | undefined,
  to?: string | number,
  within?: string,
): Stay | undefined {
  if (from === undefined) return undefined;
  try {
    const open = { from: -Infinity, to: Infinity, sure: true };
    const end = to === undefined ? undefined : always(to) ? open : roughly(to, within);
    const a = bounded(always(from) ? open : roughly(from, within), -Infinity, end?.to ?? Infinity, within);
    const b = end ? bounded(end, a.from, Infinity, within) : a;
    // only what is known exactly can be over in no time
    if (!(b.to > a.from || (b.to === a.from && a.sure && b.sure))) return undefined;
    const words = to === undefined ? a.words : (a.words ?? b.words) && `${from} to ${to}`;
    return {
      ...{ from: a.from, to: b.to },
      surely: [a.sure ? a.from : a.to, b.sure ? b.to : b.from],
      ...(words && { words }),
    };
  } catch (e) {
    if (e instanceof Untold) throw e;
    return undefined;
  }
}
