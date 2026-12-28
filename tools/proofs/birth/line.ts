/** The line of time from the disc of dust to the last great blows, and where the eye is along it. */
import { type Moment, moment, order, SECONDS, secondsBetween, secondsLater } from '@hkp/contract';
import type { Frames } from '@hkp/engine';
import { between, type Eye, eyeAt, type Look } from './scene.ts';

const AU = 149_597_870_700;
const EARTH = 6.371e6;
const MOON = 1.7374e6;
const STRUCK = moment('4519 Ma');
const HOUR = 3600;
const YEAR = SECONDS;
const MILLION = 1e6 * YEAR;

/** How long the whole line takes when time runs by itself, in seconds. */
export const LASTS = 170;

/** Goes from one number to another evenly, or by equal shares. */
const even = (a: number, b: number) => (f: number) => a + (b - a) * f;
const shares = (a: number, b: number) => (f: number) => a * (b / a) ** f;

/**
 * What the date is along the line, part by part: seconds since the great impact, for each share of the part. Each part ends
 * where the next one begins.
 */
const FIRST = -(4568.1 - 4519) * MILLION;
const GAS_GONE = -(4563.432_858 - 4519) * MILLION;
/** Early on more of the small worlds met, so more room is given to it. */
const HEAD = 4e4 * YEAR;
const early = shares(HEAD, -GAS_GONE - 1e5 * YEAR + HEAD);
export const PARTS: readonly (readonly [until: number, date: (f: number) => number])[] = [
  [0.2, even(FIRST, GAS_GONE)],
  [0.36, (f) => GAS_GONE + early(f) - HEAD],
  [0.42, (f) => -shares(1e5 * YEAR, 30 * 86_400)(f)],
  [0.455, (f) => -shares(30 * 86_400, 1.5 * HOUR)(f)],
  [0.47, even(-1.5 * HOUR, 0)],
  [0.57, (f) => 15 * HOUR * f ** 1.4],
  [0.62, even(15 * HOUR, 24 * HOUR)],
  [0.72, shares(24 * HOUR, (4519 - 4400) * MILLION)],
  [0.94, (f) => (4519 - 4400 + 600 * f ** 1.2) * MILLION],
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

/** Where the eye is at some spots of the line. Between two it goes softly from one to the next. */
const HERE = [0, 0, 0] as const;
const EYES: readonly (readonly [at: number, eye: Eye])[] = [
  [0, eyeAt('solar-system', HERE, 70 * AU, 100, 38)],
  [0.05, eyeAt('solar-system', HERE, 40 * AU, 118, 30)],
  [0.12, eyeAt('solar-system', HERE, 12.7 * AU, 152, 17)],
  [0.17, eyeAt('solar-system', HERE, 14 * AU, 175, 24)],
  [0.22, eyeAt('solar-system', HERE, 7 * AU, 190, 40)],
  [0.36, eyeAt('solar-system', HERE, 4.2 * AU, 205, 38)],
  [0.455, eyeAt('earth-moon', HERE, 14 * EARTH, 240, 32)],
  [0.475, eyeAt('earth-moon', HERE, 5 * EARTH, 252, 32)],
  [0.57, eyeAt('earth-moon', HERE, 11 * EARTH, 290, 30)],
  // from here on it goes round with the Moon, whose first axis points to the Earth
  [0.62, eyeAt('moon', [-0.1 * MOON, 0, 0], 4.2 * MOON, 24, 14)],
  [0.7, eyeAt('moon', HERE, 3.2 * MOON, 14, 10)],
  [0.76, eyeAt('moon', HERE, 2.5 * MOON, 4, 12)],
  [1, eyeAt('moon', HERE, 2.3 * MOON, -24, 8)],
];

export const eyeOn = (where: Frames, x: number, when: Moment): Eye => {
  const i = Math.min(
    EYES.length - 2,
    Math.max(
      0,
      EYES.findLastIndex(([at]) => at <= x),
    ),
  );
  const [[a, one], [b, two]] = [EYES[i]!, EYES[i + 1]!];
  const f = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return between(where, one, two, when, f * f * (3 - 2 * f));
};

/** What is seen at a spot of the line, while the line goes by at so many shares of it in a second. */
export const lookAt = (where: Frames, x: number, speed: number): Look => {
  const when = dateAt(x);
  const step = 1e-5;
  const [a, b] = [Math.max(0, x - step), Math.min(1, x + step)];
  const pace = ((secondsBetween(dateAt(a), dateAt(b)) / SECONDS) * speed) / (b - a);
  return { when, eye: eyeOn(where, x, when), pace };
};
