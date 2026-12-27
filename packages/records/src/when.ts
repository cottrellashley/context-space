/**
 * Dates. In a record a date is a string in the Extended Date/Time Format (EDTF, now part of ISO 8601-2), because that
 * can say "about" and "perhaps". Everywhere else it is one number, the calendar year with its fraction. A double is good
 * to about a minute and a half at the beginning of the universe and to far less than a second today.
 */

/** From the first to the last moment that a date can mean. */
export interface Window {
  readonly from: number;
  readonly to: number;
  /** It was written with a `~`, a `?` or a `%`. */
  readonly doubt: boolean;
}
export interface Span extends Window {
  readonly starts: Window;
  readonly ends: Window;
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31] as const;
const leap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const monthLong = (y: number, m: number): number => DAYS[m]! + (m === 1 && leap(y) ? 1 : 0);
const yearLong = (y: number): number => (leap(y) ? 366 : 365);
export const DAY = 1 / 365.2425;

/** A day of the calendar as a number. January is 1. */
export function year(y: number, month = 1, day = 1, hour = 0): number {
  let n = day - 1 + hour / 24;
  for (let i = 0; i < month - 1; i++) n += monthLong(y, i);
  return y + n / yearLong(y);
}

function one(text: string): Window {
  const doubt = /[?~%]/.test(text);
  const t = text.replace(/[?~%]/g, '');
  const far = /^Y(-?\d+)(?:E(\d+))?(?:S(\d+))?$/.exec(t);
  if (far) {
    const y = Number(far[1]) * 10 ** Number(far[2] ?? 0);
    // how many of its figures are known says how wide the date is
    const wide = far[3] ? 10 ** (Math.floor(Math.log10(Math.abs(y))) + 1 - Number(far[3])) : 1;
    return { from: y - wide / 2, to: y + wide / 2, doubt };
  }
  // a year of which only the century or the ten years are known, such as 09XX or 173X
  const some = /^(?=.{4}$)(\d{2,3})X{1,2}$/.exec(t);
  if (some) {
    const wide = 10 ** (4 - some[1]!.length);
    return { from: Number(some[1]) * wide, to: (Number(some[1]) + 1) * wide, doubt };
  }
  const p = /^(-?\d{4})(?:-(\d\d))?(?:-(\d\d))?(?:T(\d\d):(\d\d))?$/.exec(t);
  if (!p) throw new Error(`Not a date: ${text}`);
  const y = Number(p[1]);
  if (!p[2]) return { from: y, to: y + 1, doubt };
  const m = Number(p[2]);
  if (m < 1 || m > 12) throw new Error(`There is no such month: ${text}`);
  if (!p[3]) return { from: year(y, m), to: m === 12 ? y + 1 : year(y, m + 1), doubt };
  const d = Number(p[3]);
  if (d < 1 || d > monthLong(y, m - 1)) throw new Error(`There is no such day: ${text}`);
  if (p[4]) {
    const at = year(y, m, d, Number(p[4]) + Number(p[5]) / 60);
    return { from: at, to: at, doubt };
  }
  return {
    from: year(y, m, d),
    to: d === monthLong(y, m - 1) && m === 12 ? y + 1 : year(y, m, d + 1),
    doubt,
  };
}

/** A date, or a span of time as two dates with a slash. An open end is `..`. */
export function readWhen(text: string): Span {
  const [a, b] = text.split('/') as [string, string?];
  if (b === undefined) {
    const w = one(a);
    return { ...w, starts: w, ends: w };
  }
  const starts = a === '..' ? { from: -Infinity, to: -Infinity, doubt: false } : one(a);
  const ends = b === '..' ? { from: Infinity, to: Infinity, doubt: false } : one(b);
  return { from: starts.from, to: ends.to, starts, ends, doubt: starts.doubt || ends.doubt };
}

/** So many years in words, with three figures. */
function long(years: number): string {
  const [n, word] =
    years >= 1e9 ? [years / 1e9, ' billion'] : years >= 1e6 ? [years / 1e6, ' million'] : [years, ''];
  return `${Number(n.toPrecision(3)).toLocaleString('en-GB')}${word} years`;
}

/** A moment of the calendar in words, to the day, the month or the year. */
export function sayYear(at: number, to: 'day' | 'month' | 'year' = 'day'): string {
  const y = Math.floor(at);
  if (y < 1) return `${1 - y} BC`;
  if (to === 'year') return String(y);
  let n = (at - y) * yearLong(y) + 1e-6;
  let m = 0;
  while (m < 11 && n >= monthLong(y, m)) n -= monthLong(y, m++);
  return to === 'month' ? `${MONTHS[m]} ${y}` : `${Math.floor(n) + 1} ${MONTHS[m]} ${y}`;
}

/** A date as it was recorded, in words, with its doubt. Before the last ice age it is so many years ago. */
export function sayWhen(text: string): string {
  const word = (t: string): string => {
    if (t === '..') return 'now';
    const w = one(t);
    if (w.to < -10000) return `${w.doubt ? 'about ' : ''}${long(2000 - (w.from + w.to) / 2)} ago`;
    const wide = w.to - w.from;
    if (/X/.test(t)) return `${w.doubt ? 'about ' : ''}the ${w.from}s`;
    const s = sayYear(
      w.from + Math.min(wide / 4, DAY / 4),
      wide > 0.5 ? 'year' : wide > 0.05 ? 'month' : 'day',
    );
    return w.doubt ? `about ${s}` : s;
  };
  const [a, b] = text.split('/') as [string, string?];
  if (b === undefined) return word(a);
  return b === '..' ? `from ${word(a)}` : `${word(a)} to ${word(b)}`;
}

/** Words without capitals, accents, signs and a leading article, for comparing them. */
export const plain = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/^(the|a|an) /, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
