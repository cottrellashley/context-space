import { ease, mix } from '@hkp/engine';
import { METRES } from './facts.ts';

/** What it is made of. Lengths are in units of the drawing. */
export interface Arms {
  /** The y of the point it hangs from. */
  readonly pivot: number;
  readonly one: number;
  readonly two: number;
  /** The second weight, when the first is 1. */
  readonly weight: number;
  /** How large the two weights are drawn, from the middle to the edge. */
  readonly big: number;
  readonly small: number;
}

/** An arm of 0.994 metres swings from one side to the other in one second. */
const SECONDS_ARM = 0.994 / METRES;
/** Both arms together, once there are two. Turned right round they still fit in the picture. */
const REACH = 0.54;
/** The second arm to begin with. It is inside the first weight, and weighs nothing. */
const BUD = 0.02;
/** The lowest that a weight can hang. */
const FOOT = 0.49;

/** The arms, from one that beats seconds to two of the same length, as `second` goes from 0 to 1. */
export function armsAt(second: number): Arms {
  const two = mix(BUD, REACH / 2, second);
  const one = mix(SECONDS_ARM + BUD, REACH, ease(second, 0, 0.35)) - two;
  const big = mix(0.058, 0.044, ease(second, 0, 0.7));
  // a weight of the same stuff that weighs an eighth is half as wide
  const small = 0.044 * Math.cbrt(second);
  return { pivot: FOOT - one - two - Math.max(small, big - two), one, two, weight: second, big, small };
}

/** Where the two weights are, when the arms point this way. Angles are in radians from straight down. */
export function placesOf(
  arms: Arms,
  one: number,
  two: number,
): readonly [x1: number, y1: number, x2: number, y2: number] {
  const x = arms.one * Math.sin(one);
  const y = arms.pivot + arms.one * Math.cos(one);
  return [x, y, x + arms.two * Math.sin(two), y + arms.two * Math.cos(two)];
}
