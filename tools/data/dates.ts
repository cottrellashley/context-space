import {
  dateOf,
  type Moment,
  OPEN,
  onDate,
  order,
  SECONDS,
  secondsLater,
  stretchOf,
  years,
} from '@hkp/contract';
import { EVER } from '@hkp/data';

/** A date as somebody wrote it: the stretch that it lies in, and whether it says more than that. */
export interface Rough {
  readonly from: Moment;
  readonly to: Moment;
  /** `false` when it was at some moment of that stretch, and nobody knows at which. An end that nobody told is infinite. */
  readonly sure: boolean;
  /** What was written, where a plain date would say more than is known, or something else. */
  readonly words?: string;
}

/**
 * A date so many years later, as people count. A whole number of years ends on the same day of the calendar, and less
 * than that is counted in whole seconds where it comes to them.
 */
export function onward(m: Moment, years: number): Moment {
  if (!Number.isFinite(m.day)) return m;
  if (Number.isInteger(years)) {
    const { year, month, day } = dateOf(m);
    return { day: onDate(year + years, month, day).day, second: m.second };
  }
  const [exact, whole] = [years * SECONDS, Math.round(years * SECONDS)];
  return secondsLater(m, Math.abs(exact - whole) < 1e-3 ? whole : exact);
}

/**
 * Reads a date that may be known only roughly: `between 1810 and 1842`, `about 1660`, `1840s`, `17th century`,
 * `before 1842`, `by 1842`, `after 1842`. A date with `Julian` after it is one of the old calendar, and keeps its words.
 *
 * `before 1842` ends where 1842 begins, `by 1842` ends with 1842, and `after 1842` begins when 1842 is over. Their other
 * end is infinite here, because they do not tell it. How far off `about` can be is not told either, and it is not for a
 * program to guess, so the recipe has to say it.
 */
export function roughly(text: string | number, within?: string): Rough {
  if (Number.isNaN(text)) throw new Error('This is not a date');
  const words = String(text).trim();
  const known = (from: Moment, to: Moment): Rough => ({ from, to, sure: true });
  const between = (from: Moment, to: Moment): Rough => ({ from, to, sure: false, words });
  if (typeof text === 'number') return known(...stretchOf(text));
  let m = /^between\s+(.+?)\s+and\s+(.+)$/i.exec(words);
  if (m) return between(stretchOf(m[1]!)[0], stretchOf(m[2]!)[1]);
  m = /^(?:about|around|circa|ca\.?|c\.?)\s+(.+)$/i.exec(words) ?? /^(.+?)\s*[~?]$/.exec(words);
  if (m) {
    if (!within) throw new Untold(words);
    const [[from, to], off] = [stretchOf(m[1]!), years(within)];
    return between(onward(from, -off), onward(to, off));
  }
  m = /^(-?\d{1,3})0s$/.exec(words);
  if (m) return between(onDate(Number(m[1]) * 10), onDate(Number(m[1]) * 10 + 10));
  m = /^(\d{1,2})(?:st|nd|rd|th)\s+century(\s+bce?)?$/i.exec(words);
  if (m) {
    const n = Number(m[1]);
    const from = m[2] ? 1 - n * 100 : (n - 1) * 100 + 1;
    return between(onDate(from), onDate(from + 100));
  }
  m = /^(by|before|after)\s+(.+)$/i.exec(words);
  if (m) {
    const [way, [from, to]] = [m[1]!.toLowerCase(), stretchOf(m[2]!)];
    return way === 'after' ? between(to, OPEN) : between(EVER, way === 'by' ? to : from);
  }
  const plain = known(...stretchOf(words));
  return /julian/i.test(words) ? { ...plain, words } : plain;
}

/** A date does not say how far off it can be, and nothing else does. The recipe has to. */
class Untold extends Error {
  constructor(words: string) {
    super(`"${words}" does not say how far off it can be. Say it under "when.within"`);
  }
}

/** A thing in time: from when to when it may have been there, and from when to when it was there for certain. */
export interface Stay {
  readonly from: Moment;
  readonly to: Moment;
  readonly surely: readonly [from: Moment, to: Moment];
  readonly words?: string;
}

const always = (text: string | number | undefined): boolean => text === '*';

/**
 * Gives a rough date the end that it does not tell. That is where the thing itself begins or ends, if that is known.
 * Otherwise the recipe has to say how far to go.
 */
function bounded(date: Rough, first: Moment, last: Moment, within?: string): Rough {
  if (date.sure) return date;
  const off = (): number => {
    if (!within) throw new Untold(date.words!);
    return years(within);
  };
  const told = (m: Moment): boolean => Number.isFinite(m.day);
  const from = told(date.from) ? date.from : told(first) ? first : onward(date.to, -off());
  const to = told(date.to) ? date.to : told(last) ? last : onward(date.from, off());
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
    const open = { from: EVER, to: OPEN, sure: true };
    const end = to === undefined ? undefined : always(to) ? open : roughly(to, within);
    const a = bounded(always(from) ? open : roughly(from, within), EVER, end?.to ?? OPEN, within);
    const b = end ? bounded(end, a.from, OPEN, within) : a;
    // only what is known exactly can be over in no time
    const long = order(b.to, a.from);
    if (!(long > 0 || (long === 0 && a.sure && b.sure))) return undefined;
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
