/**
 * When.
 *
 * A moment is a day and the seconds into it. Days are whole, and counted from 1 January 2000 in the calendar of today,
 * carried back without end. So a tenth of a second counts as much at the birth of the Earth as it does now, and what
 * was written as the same date is the same moment to the last digit.
 *
 * The Bang is the start of its day. So the first moments are simply that many seconds, and can be told apart however
 * close to it they are.
 *
 * A single number cannot do this. A decimal year steps 15 seconds at 3.9 billion years ago, so an hour there would
 * go by in jumps.
 */
export interface Moment {
  /** Whole days since the start of 1 January 2000, and less than 0 before it. Infinite for an end that is open. */
  readonly day: number;
  /** Seconds into that day, from 0 up to 86,400. */
  readonly second: number;
}

/**
 * What a person may write in a file: a year (1754), words such as "4568 Ma" or "1754-07-10", or years after the Bang.
 * A year with a fraction, such as 1754.5, is a point in it.
 */
export type MomentText = number | string | Moment | { readonly bang: number };

/** Seconds in a day. */
export const DAY = 86_400;
/** Days in a year of our calendar, over its whole round of 400 years. A stretch of time in years is told in these. */
export const DAYS = 365.2425;
/** Seconds in such a year. */
export const SECONDS = DAYS * DAY;

/** A moment from any number of days and seconds, whole or not. */
export const momentAt = (day: number, second = 0): Moment => {
  if (!Number.isFinite(day)) return { day, second: 0 };
  const whole = Math.floor(day);
  const all = second + (day - whole) * DAY;
  const over = Math.floor(all / DAY);
  const rest = all - over * DAY;
  // a hair before midnight can round up to midnight
  return rest >= DAY ? { day: whole + over + 1, second: 0 } : { day: whole + over + 0, second: rest + 0 };
};

// ----------------------------------------------------------------------------------------------------- the calendar

const leap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const daysIn = (y: number): number => (leap(y) ? 366 : 365);
const BEFORE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334] as const;
const dayOfYear = (y: number, month: number, day: number): number =>
  BEFORE[month - 1]! + (leap(y) && month > 2 ? 1 : 0) + day - 1;
const daysInMonth = (y: number, month: number): number =>
  month === 12 ? 31 : dayOfYear(y, month + 1, 1) - dayOfYear(y, month, 1);

/** The day on which a year begins. It is a whole number at any age. */
const newYear = (y: number): number => {
  const p = y - 1;
  return 365 * p + Math.floor(p / 4) - Math.floor(p / 100) + Math.floor(p / 400) - 730_119;
};
/** The year that a day lies in. */
const yearWith = (day: number): number => {
  let y = 2000 + Math.floor(day / DAYS);
  while (newYear(y) > day) y--;
  while (newYear(y + 1) <= day) y++;
  return y;
};

/** The moment of a date in the calendar of today, carried back. Year 0 is 1 BC. */
export const onDate = (year: number, month = 1, day = 1, hours = 0): Moment =>
  momentAt(newYear(year) + dayOfYear(year, month, day), hours * 3600);

/** The day of a date in the calendar of Julius Caesar, which sources use before 1582, and in some countries until 1923. */
const julianDay = (year: number, month: number, day: number): number => {
  const late = month < 3 ? 1 : 0;
  const [y, m] = [year + 4800 - late, month + 12 * late - 3];
  return day + Math.floor((153 * m + 2) / 5) + 365 * y + Math.floor(y / 4) - 32_083 - 2_451_545;
};

export interface CalendarDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly hours: number;
}

/** The date of a moment, in the calendar of today. */
export const dateOf = (m: Moment): CalendarDate => {
  const year = yearWith(m.day);
  const whole = m.day - newYear(year);
  let month = 12;
  while (month > 1 && dayOfYear(year, month, 1) > whole) month--;
  return { year, month, day: whole - dayOfYear(year, month, 1) + 1, hours: m.second / 3600 };
};

/** The decimal year of a moment, to show and to sort by. Long ago it cannot tell the hours apart, so never go on from it. */
export const yearOf = (m: Moment): number => {
  if (!Number.isFinite(m.day)) return m.day;
  const y = yearWith(m.day);
  return y + (m.day - newYear(y) + m.second / DAY) / daysIn(y);
};

const inYear = (year: number): Moment => {
  if (!Number.isFinite(year)) return { day: year, second: 0 };
  const y = Math.floor(year);
  // to a thousandth of a second, so that a date that was made into a year comes back as it was
  return momentAt(newYear(y), Math.round((year - y) * daysIn(y) * DAY * 1000) / 1000);
};

// ------------------------------------------------------------------------------------------------- going from one to another

/** The Bang. The age of the universe is 13.787 billion years (Planck 2018, arXiv 1807.06209). */
export const BANG: Moment = onDate(2000 - 13_787_000_000);
/** The end of what is not over. */
export const OPEN: Moment = { day: Number.POSITIVE_INFINITY, second: 0 };

/** Less than 0 when a is before b, 0 when they are the same, and more than 0 when it is after. For sorting as well. */
export const order = (a: Moment, b: Moment): number =>
  a.day === b.day ? a.second - b.second : a.day < b.day ? -1 : 1;

/** How many seconds b comes after a. */
export const secondsBetween = (a: Moment, b: Moment): number =>
  a.day === b.day ? b.second - a.second : (b.day - a.day) * DAY + (b.second - a.second);

/** How many years b comes after a. */
export const between = (a: Moment, b: Moment): number => secondsBetween(a, b) / SECONDS;

/** A moment so many seconds later. */
export const secondsLater = (m: Moment, seconds: number): Moment => {
  const whole = Math.trunc(seconds / DAY);
  return momentAt(m.day + whole, m.second + (seconds - whole * DAY));
};

/** A moment so many years later. */
export const later = (m: Moment, years: number): Moment => {
  const days = years * DAYS;
  const whole = Math.trunc(days);
  return momentAt(m.day + whole, m.second + (days - whole) * DAY);
};

/** Years since the Bang. */
export const sinceBang = (m: Moment): number => between(BANG, m);

/** Days since noon on 1 January 2000, evenly counted, as astronomers do. */
export const daysOf = (m: Moment): number => m.day - 0.5 + m.second / DAY;

// ------------------------------------------------------------------------------------------------------ what people write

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
    `"${text}" is not a moment. Write a year (1754), a date (1754-07-10), "44 BC", "4568 Ma", "12 ka", "Bang + 380 kyr" or "4519 Ma + 16 hours".`,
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

const number = (text: string): number => Number(text.replaceAll(',', ''));
const point = (at: Moment): readonly [Moment, Moment] => [at, at];
const wholeYear = (y: number): readonly [Moment, Moment] => [onDate(y), onDate(y + 1)];

const DATE =
  /^(-?\d{1,6})-(\d{2})(?:-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}(?:\.\d+)?))?)?)?(\s*\(?julian\)?)?$/i;

/**
 * What a person wrote, as the stretch it stands for. 1754 is a whole year, "1754-07" a month and "1754-07-10" a day.
 * Anything told as so long ago is a point.
 *
 * Dates are taken as those of today's calendar, carried back. A source from before 1582 mostly has the older one, so
 * write "-0043-03-15 Julian" for the Ides of March.
 */
export const stretchOf = (text: MomentText): readonly [Moment, Moment] => {
  if (typeof text === 'number') return Number.isInteger(text) ? wholeYear(text) : point(inYear(text));
  if (typeof text !== 'string') return point('bang' in text ? later(BANG, text.bang) : text);
  const t = text.trim();
  if (/^the bang$|^bang$/i.test(t)) return point(BANG);
  let m = /^bang\s*\+\s*(.+)$/i.exec(t);
  if (m) return point(later(BANG, years(m[1]!)));
  m = /^(.+?)\s+([+-])\s+([\d.,]+(?:e[+-]?\d+)?\s*[a-z]+)$/i.exec(t);
  if (m) return point(later(moment(m[1]!), years(m[3]!) * (m[2] === '-' ? -1 : 1)));
  m = /^([\d.,]+(?:e[+-]?\d+)?)\s*(ka|ma|ga)$/i.exec(t);
  // to a whole year, because nobody who counts in thousands means more than that
  if (m) return point(onDate(Math.round(2000 - number(m[1]!) * AGO[m[2]!.toLowerCase()]!)));
  m = /^([\d,]+)\s*(?:bc|bce)$/i.exec(t);
  if (m) return wholeYear(1 - number(m[1]!));
  m = /^(?:ad\s*)?(-?\d{1,6})(?:\s*(?:ad|ce))?$/i.exec(t);
  if (m) return wholeYear(Number(m[1]));
  m = DATE.exec(t);
  if (!m) return bad(text);
  const [y, month, day] = [Number(m[1]), Number(m[2]), m[3] ? Number(m[3]) : 0];
  if (month < 1 || month > 12) return bad(text);
  if (m[7]) {
    // the old calendar has a 29 February every four years
    const last = month === 2 ? (y % 4 === 0 ? 29 : 28) : daysInMonth(y, month);
    if (!day || day > last) return bad(text);
  } else if (day > daysInMonth(y, month)) return bad(text);
  if (!day) return [onDate(y, month), month === 12 ? onDate(y + 1) : onDate(y, month + 1)];
  const from = m[7] ? momentAt(julianDay(y, month, day)) : onDate(y, month, day);
  if (m[4]) return point(momentAt(from.day, Number(m[4]) * 3600 + Number(m[5]) * 60 + Number(m[6] ?? 0)));
  return [from, momentAt(from.day + 1)];
};

/** The moment that a person wrote. Of a year, a month or a day it is the start. */
export const moment = (text: MomentText): Moment => stretchOf(text)[0];

/** From and to as a person wrote them. The last year, month or day is counted in full. `null` leaves an end open. */
export const span = (
  from: MomentText | null | undefined,
  to: MomentText | null | undefined,
): readonly [Moment, Moment] => [
  from == null ? BANG : stretchOf(from)[0],
  to == null ? OPEN : stretchOf(to)[1],
];
