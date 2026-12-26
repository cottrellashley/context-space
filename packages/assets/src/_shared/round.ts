import { DEGREE, ease, mix, TAU } from '@hkp/engine';

/**
 * How the things lie on the page that go round the Earth: the dust that it was made of, the ring that was thrown off when it was
 * struck, and the Moon, which was made of the ring. They are all seen from a little above, and lean one way.
 *
 * The axis of the Earth leans on the page as it leans in truth, so this is about a fifth of a right angle away from its equator, as
 * the round of the Moon is.
 */
export const OPEN = 0.42;
export const LEAN = 46.5 * DEGREE;

/** How long the Moon takes to go round once, in seconds. It is four weeks in truth, and nobody would see it move. */
const ROUND = 150;
/** It stands at the upper left to begin with, where there is room for it on a phone and on a desk. */
const FIRST = -94 * DEGREE;

/**
 * Where on its round the Moon is, in radians. At 0 it is straight behind the Earth, and from there it goes to the left, and then
 * passes in front from left to right. It keeps one side to the Earth, so this is also the longitude that faces the reader.
 */
export const roundAt = (seconds: number): number => FIRST - (seconds / ROUND) * TAU;

/** From the middle of the Earth to its edge, in heights of the Earth. */
const EDGE = 0.5;

/**
 * The place on the page of what is so far round, when its round is so wide.
 *
 * On a true round the Moon would be out of sight behind the Earth for most of a minute each time, and a reader who went to it
 * then would arrive at nothing but the Earth. `seen` is from 0 to 1, and at 1 it follows the edge of the Earth on the far side,
 * where half of it looks over.
 */
export function placeAt(round: number, wide: number, seen: number): readonly [x: number, y: number] {
  const far = Math.cos(round);
  const across = mix(wide, EDGE, seen * ease(far, -0.1, 0.8)) * Math.sin(round);
  const up = mix(wide * OPEN, EDGE, seen * ease(far, -0.5, 0.5)) * far;
  const [c, s] = [Math.cos(LEAN), Math.sin(LEAN)];
  return [across * c + up * s, across * s - up * c];
}
