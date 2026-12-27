import { AU, between, DAYS, dateOf, LIGHT_YEAR, type Moment, secondsLater } from '@hkp/contract';
import type { SetAbout } from './files.ts';

/** Numbers of the block in words, for lists and for the agent. */
const MONTHS = 'January February March April May June July August September October November December'.split(
  ' ',
);

export const sayNumber = (n: number): string =>
  Number(n.toPrecision(Math.abs(n) < 1000 ? 3 : 15)).toLocaleString('en-GB', { maximumFractionDigits: 2 });

/** A year, or a closer date if `long` says that less than a year is meant. */
export function sayWhen(at: Moment, long = 1): string {
  const { year, month, day } = dateOf(at);
  const ago = 2000 - year;
  if (ago > 1e5) {
    const [size, word] = ago >= 1e9 ? [1e9, 'billion'] : ago >= 1e6 ? [1e6, 'million'] : [1e3, 'thousand'];
    return `${Number((ago / size).toPrecision(3))} ${word} years ago`;
  }
  const name = year > 0 ? `${year}` : `${1 - year} BC`;
  if (long > 0.99) return name;
  return long > 0.07 ? `${MONTHS[month - 1]} ${name}` : `${day} ${MONTHS[month - 1]} ${name}`;
}

/** A stretch. One that is a whole year, month or day is said as that. */
export function saySpan(from: Moment, to: Moment): string {
  if (!Number.isFinite(from.day)) return Number.isFinite(to.day) ? `until ${sayWhen(to)}` : 'always';
  if (!Number.isFinite(to.day)) return `since ${sayWhen(from)}`;
  const long = between(from, to);
  if (long < 1.01) return sayWhen(from, long);
  // the end of 1913 is where 1914 begins, so what is said is the last second before it
  const [a, b] = [sayWhen(from), sayWhen(secondsLater(to, -1))];
  return a === b ? a : `${a} to ${b}`;
}

/** What of a source is not here, because nobody could place it. */
export function sayLeft({ left }: SetAbout): string {
  if (!left) return '';
  const rows = `${sayNumber(left.rows)} ${left.rows === 1 ? 'row' : 'rows'} of it could not be placed`;
  return left.part === undefined ? `${rows}.` : `${rows}, with ${sayNumber(left.part * 100)}% of all.`;
}

export function sayFar(metres: number): string {
  const say = (n: number, unit: string): string =>
    `${Number(n.toPrecision(n < 100 ? 2 : 3)).toLocaleString('en-GB')} ${unit}`;
  if (metres < 1e-6) return say(metres * 1e9, 'nm');
  if (metres < 1) return say(metres * 1e3, 'mm');
  if (metres < 1000) return say(metres, 'm');
  if (metres < 1e10) return say(metres / 1e3, 'km');
  if (metres < 1e15) return say(metres / AU, 'au');
  return say(metres / LIGHT_YEAR, 'light years');
}

export function sayYears(years: number): string {
  if (years >= 1.5) return `${sayNumber(Math.round(years))} years`;
  if (years >= 0.9) return 'a year';
  if (years >= 1.5 / 12) return `${Math.round(years * 12)} months`;
  const hours = years * DAYS * 24;
  if (hours >= 36) return `${Math.round(hours / 24)} days`;
  if (hours >= 23.5) return 'a day';
  return hours >= 1.5 ? `${Math.round(hours)} hours` : 'an hour';
}
