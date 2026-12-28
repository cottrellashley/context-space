/** The line of time from the disc of dust to the last great blows, and where the eye is along it. */
import { type Moment, moment, order, SECONDS, secondsBetween, secondsLater } from '@hkp/contract';
import type { Frames } from '@hkp/engine';
import { between, type Eye, eyeAt, type Look } from './scene.ts';

const AU = 149_597_870_700;
const EARTH = 6.371e6;
const MOON = 1.7374e6;
const STRUCK = moment('4519 Ma');
const HOUR = 3600;
const DAY = 86_400;
const YEAR = SECONDS;
const MILLION = 1e6 * YEAR;

/** How long the whole line takes when time runs by itself, in seconds. */
export const LASTS = 170;

/** Goes from one number to another evenly, or by equal shares. */
const even = (a: number, b: number) => (f: number) => a + (b - a) * f;
const shares = (a: number, b: number) => (f: number) => a * (b / a) ** f;
/** The same, but the shares are small at first and grow. */
const rushing = (a: number, b: number, first: number) => (f: number) =>
  a * (b / a) ** (first * f + (1 - first) * f * f);

/**
 * What the date is along the line, part by part: seconds since the great impact, for each share of the part. Each part ends
 * where the next one begins.
 */
const FIRST = -(4568.09 - 4519) * MILLION;
const GAS_GONE = -(4563.432_858 - 4519) * MILLION;
/** Early on more of the small worlds met, so more room is given to it. */
const HEAD = 4e4 * YEAR;
const early = shares(HEAD, -GAS_GONE - 1e5 * YEAR + HEAD);
export const PARTS: readonly (readonly [until: number, date: (f: number) => number])[] = [
  [0.2, even(FIRST, GAS_GONE)],
  [0.36, (f) => GAS_GONE + early(f) - HEAD],
  [0.41, (f) => -shares(1e5 * YEAR, 40 * DAY)(f)],
  // now the years no longer fly by, so that the eye can go to the Earth
  [0.435, even(-40 * DAY, -14 * DAY)],
  [0.465, (f) => -shares(14 * DAY, 1.5 * HOUR)(f)],
  [0.475, even(-1.5 * HOUR, 0)],
  [0.57, (f) => 14 * HOUR * f ** 1.4],
  [0.62, even(14 * HOUR, 22 * HOUR)],
  [0.735, rushing(22 * HOUR, (4519 - 4450) * MILLION, 0.027)],
  [0.94, even((4519 - 4450) * MILLION, (4519 - 3800) * MILLION)],
  [1, even((4519 - 3800) * MILLION, (4519 - 3051) * MILLION)],
];

export const dateAt = (x: number): Moment => {
  const at = Math.min(1, Math.max(0, x));
  let from = 0;
  for (const [until, date] of PARTS) {
    if (at <= until) return secondsLater(STRUCK, date((at - from) / (until - from)));
    from = until;
  }
  return secondsLater(STRUCK, PARTS.at(-1)![1](1));
};

/** Where on the line a date lies. */
export const onLine = (when: Moment): number => {
  let [low, high] = [0, 1];
  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2;
    if (order(dateAt(mid), when) < 0) low = mid;
    else high = mid;
  }
  return high;
};

/** What the eye goes by. It passes close to each of these, and never stops at one. */
const HERE = [0, 0, 0] as const;
const EYES: readonly (readonly [at: number, eye: Eye])[] = [
  [0, eyeAt('solar-system', HERE, 62 * AU, 68, 40)],
  [0.05, eyeAt('solar-system', HERE, 40 * AU, 80, 30)],
  [0.11, eyeAt('solar-system', HERE, 12.7 * AU, 96, 15)],
  [0.17, eyeAt('solar-system', HERE, 12 * AU, 110, 24)],
  [0.22, eyeAt('solar-system', HERE, 5 * AU, 118, 38)],
  [0.36, eyeAt('solar-system', HERE, 4 * AU, 130, 36)],
  // until here the Earth goes round too quickly for the eye to go to it
  [0.404, eyeAt('solar-system', HERE, 3.4 * AU, 138, 34)],
  [0.417, eyeAt('solar-system', HERE, 2.6 * AU, 142, 34)],
  [0.435, eyeAt('earth-moon', HERE, 550 * EARTH, 148, 32)],
  [0.465, eyeAt('earth-moon', HERE, 14 * EARTH, 162, 34)],
  [0.482, eyeAt('earth-moon', HERE, 5 * EARTH, 180, 36)],
  [0.52, eyeAt('earth-moon', HERE, 9 * EARTH, 186, 32)],
  [0.57, eyeAt('earth-moon', HERE, 11 * EARTH, 190, 28)],
  [0.59, eyeAt('earth-moon', HERE, 10 * EARTH, 190, 26)],
  // from here on it goes round with the Moon, whose first axis points to the Earth. The Earth stands behind it. The change is made
  // while the Moon comes round to where the eye is
  [0.606, eyeAt('moon', [3 * MOON, 0, 0], 20 * MOON, 32, 22)],
  [0.644, eyeAt('moon', [1.2 * MOON, 0, 0], 7 * MOON, 24, 14)],
  [0.7, eyeAt('moon', [0.3 * MOON, 0, 0], 4 * MOON, 17, 10)],
  [0.77, eyeAt('moon', HERE, 2.6 * MOON, 4, 8)],
  // the greatest blow of all fell on the far side, and the dark plains lie on the near one
  [0.84, eyeAt('moon', HERE, 2.4 * MOON, 20, -14)],
  [0.92, eyeAt('moon', HERE, 2.4 * MOON, 110, 4)],
  [1, eyeAt('moon', HERE, 2.4 * MOON, 190, 8)],
];

/** Where the eye is at a spot of the line. */
export const eyeOn = (where: Frames, x: number, when: Moment): Eye => {
  const at = (i: number) => EYES[Math.min(EYES.length - 1, Math.max(0, i))]!;
  // the stretch of each eye ends half way to the next one
  const half = (i: number) => (at(i)[0] + at(i + 1)[0]) / 2;
  const i = Math.max(
    0,
    EYES.findLastIndex((_, k) => k === 0 || half(k - 1) <= x),
  );
  const share = (a: number, b: number) => (b > a ? Math.min(1, Math.max(0, (x - a) / (b - a))) : 1);
  const [low, high] = [half(i - 1), half(i)];
  const one = between(where, at(i - 1)[1], at(i)[1], when, share(half(i - 2), high));
  const two = between(where, at(i)[1], at(i + 1)[1], when, share(low, half(i + 1)));
  return between(where, one, two, when, share(low, high));
};

/** What is seen at a spot of the line, while the line goes by at so many shares of it in a second. */
export const lookAt = (where: Frames, x: number, speed: number): Look => {
  const when = dateAt(x);
  const step = 1e-5;
  const [a, b] = [Math.max(0, x - step), Math.min(1, x + step)];
  const pace = ((secondsBetween(dateAt(a), dateAt(b)) / SECONDS) * speed) / (b - a);
  return { when, eye: eyeOn(where, x, when), pace };
};
