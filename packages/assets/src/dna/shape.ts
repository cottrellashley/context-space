/** A double helix, one unit from end to end before it leans. */
import { TAU } from '@hkp/engine';
import type { Dot } from '../_shared/marks.ts';

const LENGTH = 1.06;
export const RADIUS = 0.15;
/** How often it goes round from one end to the other. */
export const TURNS = 1.55;
/**
 * From one strand round to the other. It is less than half a turn, so its grooves are wide and narrow in turn. The
 * strands run opposite ways, and this way round it is the first that is read from the top down.
 */
export const APART = 2.5;

/** A place on a strand, so far along it, once it has turned so far. */
export const on = (along: number, turn: number): Dot => [
  RADIUS * Math.sin(along * TAU * TURNS + turn),
  (along - 0.5) * LENGTH,
];

/**
 * How near it is there, from -1 at the back to 1 in front. On the way down it goes from right to left in front, and that
 * is a right-handed screw, which is what DNA is.
 */
export const near = (along: number, turn: number): number => -Math.cos(along * TAU * TURNS + turn);
