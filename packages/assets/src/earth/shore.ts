import { clamp, type Depths, Level, meshOf, type Rings } from '@hkp/engine';

const MESH = meshOf(64);

/** The new shore when the sea has fallen, and the ground beside today's coasts lies bare. */
export class Shore {
  readonly #level = new Level(MESH);
  #last: readonly unknown[] = [];

  /** All that is above the sea, coarsely, when it stands at so many metres. Nothing if it has not fallen. */
  at(heights: Depths, sea: number): Rings | undefined {
    if (sea > -1) return undefined;
    // while it has only just begun to fall the line lies inside the land that is drawn over it, so that it comes out of it
    const line = sea + 14 * (1 - clamp(-sea / 30));
    if (this.#last[0] !== heights || this.#last[1] !== line) {
      this.#last = [heights, line];
      this.#level.trace(heights.over(MESH, 0), line);
    }
    return this.#level.rings;
  }
}
