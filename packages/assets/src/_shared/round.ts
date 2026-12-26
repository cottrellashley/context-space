import { DEGREE, TAU } from '@hkp/engine';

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

/** The place on the page of what is so far round, at a distance of one from the middle. */
export function placeAt(round: number): readonly [x: number, y: number] {
  const across = Math.sin(round);
  const up = OPEN * Math.cos(round);
  const [c, s] = [Math.cos(LEAN), Math.sin(LEAN)];
  return [across * c + up * s, across * s - up * c];
}
