/**
 * When.
 *
 * A moment is a decimal year. 1754.52 lies in July 1754, 0 is the start of 1 BC, and -43 the start of 44 BC. As a
 * 64-bit number it tells a thousandth of a second apart today, and half a minute at the birth of the Earth.
 *
 * Seen from today the first moments all look the same: 10^-36 seconds after the Bang and three minutes after it are
 * the same decimal year. So a moment can also be told from the other end, in years after the Bang.
 */
export type Moment = number | { readonly bang: number };

/** What a person may write in a file: a year, `{ bang: years }`, or words such as "4568 Ma" or "1754-07-10". */
export type MomentText = Moment | string;

/** The Bang as a decimal year. The age of the universe is 13.787 billion years (Planck 2018, arXiv 1807.06209). */
export const BANG = 2000 - 13_787_000_000;

/** Days in a year of the calendar we use, over its whole round of 400 years. */
export const DAYS = 365.2425;
export const SECONDS = DAYS * 86_400;

const fromBang = (m: Moment): m is { readonly bang: number } => typeof m !== 'number';

/** The decimal year of a moment. Near the Bang it says no more than that. */
export const yearOf = (m: Moment): number => (fromBang(m) ? BANG + m.bang : m);

/** Years since the Bang. Near today it is good to half a minute. */
export const sinceBang = (m: Moment): number => (fromBang(m) ? m.bang : m - BANG);

/** How many years b comes after a, on whichever end of the line tells it best. */
export const between = (a: Moment, b: Moment): number =>
  fromBang(a) || fromBang(b) ? sinceBang(b) - sinceBang(a) : b - a;

/** A moment so many years later. It keeps to its end of the line until the other one tells it better. */
export const later = (m: Moment, years: number): Moment => {
  if (!fromBang(m)) return m + years;
  const bang = m.bang + years;
  return bang > HANDOVER ? BANG + bang : { bang };
};

/** The same moment, told from the end of the line that tells it best. */
export const told = (m: Moment): Moment => {
  const bang = sinceBang(m);
  return bang > HANDOVER ? yearOf(m) : { bang: Math.max(0, bang) };
};

/** Up to a million years after the Bang, a moment is told from there. */
const HANDOVER = 1e6;

const leap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const BEFORE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334] as const;
const dayOfYear = (y: number, month: number, day: number): number =>
  BEFORE[month - 1]! + (leap(y) && month > 2 ? 1 : 0) + day - 1;
const daysIn = (y: number): number => (leap(y) ? 366 : 365);

/** The decimal year of a date. Dates follow today's calendar, carried back. Year 0 is 1 BC. */
export const yearFrom = (year: number, month = 1, day = 1, hours = 0): number =>
  year + (dayOfYear(year, month, day) + hours / 24) / daysIn(year);

export interface CalendarDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hours: number;
}

/** The date of a decimal year. */
export const dateOf = (year: number): CalendarDate => {
  const y = Math.floor(year);
  // a hundredth of a second, so that a date that was put in comes out again
  const days = (year - y) * daysIn(y) + 1e-7;
  const whole = Math.min(daysIn(y) - 1, Math.floor(days));
  let month = 12;
  while (month > 1 && dayOfYear(y, month, 1) > whole) month--;
  return { year: y, month, day: whole - dayOfYear(y, month, 1) + 1, hours: Math.max(0, (days - whole) * 24) };
};

/**
 * Days since noon on 1 January 2000, evenly counted. Everything that turns or goes round is worked out from this,
 * because the years of a calendar are not all of the same length.
 */
export const daysOf = (year: number): number => {
  if (Math.abs(year) > 1e5) return (year - 2000) * DAYS;
  const y = Math.floor(year);
  const p = y - 1;
  const before = 365 * p + Math.floor(p / 4) - Math.floor(p / 100) + Math.floor(p / 400);
  return before + (year - y) * daysIn(y) - 730_119.5;
};

const AGO: Record<string, number> = { ka: 1e3, kyr: 1e3, ma: 1e6, myr: 1e6, ga: 1e9, gyr: 1e9 };
const STRETCH: Record<string, number> = {
  s: 1 / SECONDS,
  second: 1 / SECONDS,
  seconds: 1 / SECONDS,
  min: 60 / SECONDS,
  minutes: 60 / SECONDS,
  h: 3600 / SECONDS,
  hours: 3600 / SECONDS,
  d: 1 / DAYS,
  day: 1 / DAYS,
  days: 1 / DAYS,
  yr: 1,
  year: 1,
  years: 1,
  ...AGO,
};

const bad = (text: string): never => {
  throw new Error(
    `"${text}" is not a moment. Write a year (1754), a date (1754-07-10), "44 BC", "4568 Ma", "12 ka" or "Bang + 380 kyr".`,
  );
};

/** A stretch of time in years, from words such as "3 min", "12 days" or "20 Myr". */
export const years = (text: number | string): number => {
  if (typeof text === 'number') return text;
  const m = /^\s*([\d.,]+(?:e[+-]?\d+)?)\s*([a-z]+)\s*$/i.exec(text);
  const size = m && STRETCH[m[2]!.toLowerCase()];
  if (!m || !size)
    throw new Error(`"${text}" is not a stretch of time. Write "12 days", "300 years" or "20 Myr".`);
  return Number(m[1]!.replaceAll(',', '')) * size;
};

/**
 * What a person wrote, as the stretch it stands for. "1754" is a whole year, "1754-07" a month and "1754-07-10" a day.
 * Anything told as so long ago is a point.
 */
export const stretchOf = (text: MomentText): readonly [Moment, Moment] => {
  if (typeof text !== 'string') return [text, text];
  const t = text.trim();
  if (/^the bang$|^bang$/i.test(t)) return [{ bang: 0 }, { bang: 0 }];
  let m = /^bang\s*\+\s*(.+)$/i.exec(t);
  if (m) {
    const at = told({ bang: years(m[1]!) });
    return [at, at];
  }
  m = /^([\d.,]+(?:e[+-]?\d+)?)\s*(ka|ma|ga)$/i.exec(t);
  if (m) {
    const at = told(2000 - Number(m[1]!.replaceAll(',', '')) * AGO[m[2]!.toLowerCase()]!);
    return [at, at];
  }
  m = /^([\d,]+)\s*(?:bc|bce)$/i.exec(t);
  if (m) {
    const y = 1 - Number(m[1]!.replaceAll(',', ''));
    return [y, y + 1];
  }
  m = /^(?:ad\s*)?(-?\d{1,6})(?:\s*(?:ad|ce))?$/i.exec(t);
  if (m) {
    const y = Number(m[1]);
    return [y, y + 1];
  }
  m = /^(-?\d{1,6})-(\d{2})(?:-(\d{2})(?:[T ](\d{2}):(\d{2}))?)?$/.exec(t);
  if (!m) return bad(text);
  const [y, month, day] = [Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : 0];
  if (month < 1 || month > 12 || day > 31) return bad(text);
  if (m[4]) {
    const at = yearFrom(y, month, day, Number(m[4]) + Number(m[5]) / 60);
    return [at, at];
  }
  if (day) return [yearFrom(y, month, day), yearFrom(y, month, day, 24)];
  return [yearFrom(y, month), month === 12 ? y + 1 : yearFrom(y, month + 1)];
};

/** The moment that a person wrote. Of a year, a month or a day it is the start. */
export const moment = (text: MomentText): Moment => stretchOf(text)[0];

/** From and to as a person wrote them. The last year, month or day is counted in full. `null` leaves an end open. */
export const span = (
  from: MomentText | null | undefined,
  to: MomentText | null | undefined,
): readonly [Moment, Moment] => [
  from == null ? { bang: 0 } : stretchOf(from)[0],
  to == null ? Number.POSITIVE_INFINITY : stretchOf(to)[1],
];
