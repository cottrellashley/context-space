import type { LengthText } from './length.ts';
import type { Angle } from './page.ts';

/**
 * How a universe is built from what people have given.
 *
 * What people give is whole, and it is kept whole: a model with all its sides, a table with all its rows, a map as fine
 * as it was measured. It does not say from where it will be seen, nor how strong the computers are that will show it.
 *
 * The build makes from it what a browser loads. It leaves out whatever this universe can never show: sides that the one
 * angle does not see, and grain that is finer than the closest view. What it makes can be thrown away at any time and
 * made again. For another angle, or for stronger computers, this setting changes, and the same sources are built again.
 * No source is touched for it.
 *
 * It is set in `build.json`, once for the whole universe.
 */
export interface Build {
  /** From where the ground is seen from close by. */
  readonly angle: Angle;
  /**
   * What a model on the ground becomes.
   *
   * - `pictures`: it is drawn beforehand from the one angle, once for each state it was in.
   * - `sides`: it stays a model, with only the faces that the one angle can see.
   * - `whole`: it stays as it was given, for a universe in which the ground can be turned as well.
   */
  readonly near: 'pictures' | 'sides' | 'whole';
  /** How wide the finest dot is. Nothing finer reaches a browser. */
  readonly finest: LengthText;
}
