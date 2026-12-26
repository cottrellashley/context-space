import { type Curve, clamp, curve } from '@hkp/engine';
import earth from '../../../packages/assets/src/earth/data/curves.json' with { type: 'json' };
import moments from '../../../packages/assets/src/earth/data/moments.json' with { type: 'json' };
import moon from '../../../packages/assets/src/moon/data/curves.json' with { type: 'json' };

/** The date we draw the Moon-making collision at. It is a choice within a range of a hundred million years. */
export const BLOW = 4.5e9;
/** Where the first journey ends: this many years after the collision. */
export const THEN = 2e4;
/** One unit of the map's picture of the Solar System in metres, so that its outer planet is where Neptune is. */
export const UNIT = 4.495e12 / 0.56;
/** How long the way down takes, in seconds. */
export const LONG = 32;

type Keys = readonly (readonly [number, number])[];
const run = (keys: Keys): Curve =>
  curve(
    keys.map(([at, value]) => ({ at, value })),
    'smooth',
    'run',
  );
const rest = (keys: Keys): Curve => curve(keys.map(([at, value]) => ({ at, value })));

/**
 * How far the eye is from the ground in metres, by powers of ten, at each second of the way. `first` is how far away the
 * picture on the map would be if it were seen through the lens that the way ends with.
 */
export const way = (first: number): Curve =>
  rest([
    [0, first],
    [7, 10.7],
    [10, 8.85],
    [12.6, 7.5],
    [18.6, 7.02],
    [22.5, 5.5],
    [26, 3.7],
    [29, 2.1],
    [LONG, 0.26],
  ]);
/** How far the eye has turned from straight down to the horizon, in degrees, by the height. */
export const PITCH = run([
  [0.26, 93.5],
  [2, 88],
  [3.7, 80],
  [5.5, 61],
  [6.5, 26],
  [7.02, 0],
  [14, 0],
]);
const log = Math.log10;
/** The date at each second of the way, given where it began. */
export function dateOn(t: number, from: number, to: number): number {
  const young = 1.2e8;
  if (from > 3.9e9 || to < 3.9e9) {
    const u = ease(clamp((t - 2) / 17));
    return from + (to - from) * u;
  }
  if (t <= 9)
    return (
      (10 ** (log(1e5) + (log(young) - log(1e5)) * ease(clamp((t - 1.5) / 7.5))) - 1e5) * (1 - from / young) +
      from
    );
  if (t <= 18) return LATE.at(t);
  // the last of it is told in years after the collision, because the first chapters there are short
  const after = log(BLOW - 4.4e9) + (log(BLOW - to) - log(BLOW - 4.4e9)) * ease(clamp((t - 18) / 4));
  return BLOW - 10 ** after;
}
const LATE = run([
  [9, 1.2e8 - 1e5],
  [12, 3.4e8],
  [14, 9.5e8],
  [16, 2.6e9],
  [18, 4.4e9],
]);
export const ease = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
export const smooth = (a: number, b: number, x: number): number => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// ------------------------------------------------------------------------------------------- what the researched data say
type Row = readonly (number | string | null)[];
/** The early dates are close together, so they are read by the years since the collision. */
const told = (keys: readonly Row[]): ((ago: number) => number) => {
  const x = (ago: number): number => -log(Math.max(1, BLOW - ago));
  const early = keys.filter((k) => (k[0] as number) < BLOW);
  const line = curve(early.map((k) => ({ at: x(k[0] as number), value: k[1] as number })));
  return (ago) => line.at(x(ago));
};
export const molten = told(earth.curves.surfaceMolten.keys as readonly Row[]);
export const oceans = told(earth.curves.oceanCover.keys as readonly Row[]);
export const day = told(earth.curves.dayLength.keys as readonly Row[]);
/** In metres. */
const away = told(moon.curves.distance.keys as readonly Row[]);
export const moonAway = (ago: number): number => away(ago) * 1e6;
/** Whether water is falling: from when the rock freezes until the sea has gathered. */
export const raining = (ago: number): number => {
  const a = BLOW - ago;
  return smooth(1.75e6, 2.0e6, a) * (1 - smooth(4e6, 1.5e7, a));
};
/** One plain sentence for the moment, from the researched data. */
export function say(ago: number): string {
  const found = (
    moments as unknown as { moments: { id: string; at: number; until?: number; say: string }[] }
  ).moments.filter(
    (m) =>
      m.at < BLOW + 1 &&
      m.at >= ago &&
      (m.until ?? 0) < ago &&
      !['steam-ocean', 'early-bombardment'].includes(m.id),
  );
  return found.at(-1)?.say ?? '';
}
/** Gravity times the mass of the Earth. */
export const GM = 3.986004e14;
