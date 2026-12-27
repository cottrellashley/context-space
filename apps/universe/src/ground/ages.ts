import { smooth } from '../eye.ts';
import { HURRIED, HURRIES } from './light.ts';

/**
 * So far on the way it begins to wait for the ground of the other age, and so far on the old one begins to go. Until then the years
 * have only begun to go by.
 */
export const [WAITS, READY] = [0.16, 0.3];
/** So long the way from one age to another takes at one spot, in seconds, if nothing has to be waited for. */
export const TURNS = 4;

/** What is to be seen on the way from one age to another. */
export interface Turn {
  /** How far the years have gone by, from 0 to 1. */
  readonly years: number;
  /** How far all that stood on the old ground is still up, and all that stands on the new one has come up. */
  readonly stands: number;
  readonly comes: number;
  /** How much of the new ground can be seen over the old one. */
  readonly over: number;
  /** For the light: how many years go by in a second. In the middle there is no hour of the day. */
  readonly speed: number;
}
/**
 * Somebody stays at a spot and goes to another age. What stands on the old ground goes down, the new ground comes through the old
 * one, and then what stands there now comes up out of it. `u` is how far they are on the way, from 0 to 1.
 */
export function turnOf(u: number): Turn {
  const rush = Math.min(1, Math.max(0, (u - READY) / 0.15), Math.max(0, (1 - u) / 0.25));
  return {
    years: 0.12 * Math.min(1, u / READY) ** 1.5 + 0.88 * smooth(READY, 0.88, u),
    stands: 1 - smooth(READY, 0.55, u),
    over: smooth(0.46, 0.7, u),
    comes: smooth(0.68, 1, u),
    speed: HURRIES * (HURRIED / HURRIES) ** rush,
  };
}
