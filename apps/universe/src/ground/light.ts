import { clamp, mix } from '@hkp/engine';
import type { Vec } from '@hkp/solid';

/** The light on the ground at one moment. Ways are in metres east, up and south. */
export interface Light {
  readonly sun: Vec;
  readonly moon: Vec;
  readonly pole: Vec;
  /** How far the stars have gone round the pole, in radians. */
  readonly spin: number;
  /** From 0 in the night to 1 by day, and how much of the glow of evening or morning there is. */
  readonly day: number;
  readonly glow: number;
  /** How much of the hours can be seen: 1 while a day can be watched, and 0 when days go by too fast for that. */
  readonly hours: number;
  /** How far the year is on, from 0 to 1. It stays at the middle of summer when years go by too fast. */
  readonly season: number;
  /** From -1 in the middle of summer to 1 in the middle of winter. */
  readonly winter: number;
}
const TURN = 2 * Math.PI;
const smooth = (a: number, b: number, x: number): number => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const [TILT, SPRING] = [0.4091, 0.2205];
/** A new moon in the year 2000, and the days from one to the next. */
const [NEW_MOON, MONTH] = [10962.76, 29.530589];

/** When so many years go by in a second or more, nobody can tell what hour it is. From the first number on it gets hard. */
export const [HURRIES, HURRIED] = [3e-4, 1.3e-3];

const leap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const daysIn = (y: number): number => (leap(y) ? 366 : 365);
/** The hours of a date are those of the place that is looked at, so the Sun is highest at twelve everywhere. */
function dayOf(ago: number): { whole: number; part: number; day: number } {
  const year = 2026 - ago;
  const whole = Math.floor(year);
  const day = (year - whole) * daysIn(whole);
  return { whole, part: year - whole, day };
}
/** From where the Sun or the Moon is among the stars to where it stands over a place. */
function over(along: number, hour: number, lat: number): Vec {
  const [sd, cd] = [Math.sin(TILT) * Math.sin(along), Math.sqrt(1 - (Math.sin(TILT) * Math.sin(along)) ** 2)];
  const [s, c] = [Math.sin(lat), Math.cos(lat)];
  return [-cd * Math.sin(hour), s * sd + c * cd * Math.cos(hour), cd * s * Math.cos(hour) - sd * c];
}
const rises = (along: number): number => Math.atan2(Math.cos(TILT) * Math.sin(along), Math.cos(along));

/** `speed` is how many years go by in a second. The Moon is within a day of where it was, for as long as dates are known. */
export function lightAt(ago: number, latitude: number, speed: number): Light {
  const lat = latitude * (Math.PI / 180);
  const { whole, part, day } = dayOf(ago);
  // today is no hour of any day, so nothing can be said about its light
  const hours = ago < 1e-6 ? 0 : 1 - smooth(Math.log(HURRIES), Math.log(HURRIED), Math.log(speed));
  const summer = latitude < 0 ? 0.97 : 0.47;
  const years = ago < 1e-6 ? 1 : smooth(Math.log(0.12), Math.log(0.5), Math.log(speed));
  const season = years > 0.5 ? summer : part;
  const winter = mix(Math.cos((season - 0.05) * TURN) * (latitude < 0 ? -1 : 1), -1, years);
  const along = (part - SPRING) * TURN;
  const hour = ((day % 1) - 0.5) * TURN;
  const sun = over(along, hour, lat);
  const since = Date.UTC(2000, 0, 1) / 864e5 + (whole - 2000) * 365.2425 + part * 365.2425 - NEW_MOON;
  const far = along + ((since / MONTH) % 1) * TURN;
  const moon = over(far, hour + rises(along) - rises(far), lat);
  return {
    ...{ sun, moon, hours, season, winter },
    pole: [0, Math.sin(lat), -Math.cos(lat)],
    spin: hour + rises(along),
    day: mix(1, smooth(-0.16, 0.1, sun[1]), hours),
    glow: hours * smooth(-0.22, -0.02, sun[1]) * smooth(0.3, 0.04, sun[1]),
  };
}
/** The same light, told by an east that points so much further to the south. */
export function turnedBy(l: Light, turn: number): Light {
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  const by = ([x, y, z]: Vec): Vec => [x * c + z * s, y, z * c - x * s];
  return { ...l, sun: by(l.sun), moon: by(l.moon), pole: by(l.pole) };
}

/** The same year on a morning in early summer, for whoever comes down to the ground. */
export function morning(ago: number, latitude: number): number {
  const whole = Math.min(2025, Math.floor(2026 - ago + 1e-9));
  const days = daysIn(whole);
  return 2026 - (whole + (Math.round((latitude < 0 ? 0.96 : 0.46) * days) + 0.4) / days);
}

/** The same day at ten in the morning. */
export function forenoon(ago: number): number {
  const { whole, day } = dayOf(ago);
  // a midnight that is a little too early in the numbers is that of the day that begins
  return 2026 - (whole + (Math.floor(day + 1e-4) + 10 / 24) / daysIn(whole));
}
/**
 * A date that only says a year is the first moment of it, and one that only says a day is its first moment too. Nobody means to come
 * at midnight, so they find a morning, and one in summer if only the year was said. A date that says more stays what it is.
 */
export function waking(ago: number, latitude: number): number {
  const { part, day } = dayOf(ago);
  const near = (x: number, close: number): boolean => Math.abs(x - Math.round(x)) < close;
  if (ago < 1e-6 || !near(day, 1e-4)) return ago;
  return near(part, 1e-6) ? morning(ago, latitude) : forenoon(ago);
}

/** How fast time goes when one is so high over the ground, in years each second: from the years of a wood to real time. */
const PACES = [
  [4.5, 0],
  [3.5, -1.1],
  [2.7, -3.4],
  [1.6, -4.4],
  [0.5, -5.4],
  [-0.5, -6.5],
  [-1.7, -7.499],
] as const;
export function paceAt(high: number): number {
  const h = Math.log10(high);
  let [x, y]: readonly [number, number] = PACES[0];
  for (const [a, b] of PACES) {
    if (h >= a) return 10 ** (a === x ? b : mix(b, y, clamp((h - a) / (x - a))));
    [x, y] = [a, b];
  }
  return 10 ** y;
}

/** How much of its leaves something has, and how far they have turned, by the months in which it is in leaf. */
export function leafed(
  months: readonly number[],
  season: number,
  south: boolean,
): [leaves: number, turned: number] {
  const m = (((season * 12 + (south ? 6 : 0)) % 12) + 12) % 12;
  const from = months[0]! - 1;
  const to = months[months.length - 1]!;
  if (to - from >= 12) return [1, 0];
  return [smooth(from - 0.2, from + 0.9, m) * smooth(to + 0.1, to - 0.8, m), smooth(to - 1.9, to - 0.7, m)];
}
