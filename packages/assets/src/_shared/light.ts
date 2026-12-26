import { clamp, type Vec } from '@hkp/engine';

/**
 * Where the light on a globe comes from: the upper left, and a little from the reader's side. x is to the right, y is up and z
 * is towards the eye. The Earth and the Moon are lit by the same Sun, so they share it.
 */
export const SUN: Vec = [-0.547, 0.517, 0.657];

/** How squarely the light falls on a place of a globe, from 1 where it is overhead to -1 on the far side. */
export const lit = (x: number, y: number, z: number): number => SUN[0] * x + SUN[1] * y + SUN[2] * z;

const rounded = (u: number): number => u * u * (3 - 2 * u);

/**
 * How much of the paper is ink at a place of a globe. There is none in the light. The dark is deepest a little way in from the
 * edge, because some light always comes back from behind, and an engraver leaves that in to make a ball round.
 */
export function shadeAt(x: number, y: number, z: number, most = 0.6): number {
  const dark = 1 - rounded(clamp((lit(x, y, z) + 0.34) / 0.98));
  const edge = 1 - clamp(z);
  return most * dark * (1 - 0.42 * edge * edge * edge);
}

/** How much chalk there is at a place on the blackboard, where the light is what is drawn and the dark is left. */
export function chalkAt(x: number, y: number, z: number, most = 0.4): number {
  return most * rounded(clamp((lit(x, y, z) - 0.06) / 0.98));
}
