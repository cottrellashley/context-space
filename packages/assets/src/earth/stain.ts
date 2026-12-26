import { type Cut, Level, meshOf, once, over, type Pen, ranked, rough } from '@hkp/engine';

const MESH = meshOf(40);

/**
 * Where the ground takes on a colour first, as a share: green comes to the wet belts along the equator and in the middle
 * latitudes long before it comes to the dry ones between them.
 */
const wet = once(() => {
  const patches = rough(277, 0.5, 4, 0.5);
  return ranked(
    over(MESH, (x, y, z) => {
      const lat = Math.asin(z);
      return 0.42 * Math.cos(6.2 * lat) - 0.25 * z * z + patches(x, y, z);
    }),
  );
});
/** Rust has no such reason to be in one place before another. */
const anywhere = once(() => ranked(over(MESH, rough(619, 0.45, 4, 0.55))));

/** A colour that spreads over the land in patches, as a stain does. */
export class Stain {
  readonly #level = new Level(MESH);
  readonly #where: () => Float32Array;
  #share = -1;

  constructor(where: 'wet' | 'anywhere') {
    this.#where = where === 'wet' ? wet : anywhere;
  }

  /** Lay it over a share of the ground, within the outlines of the land. `patch` is a cut to do it with. */
  draw(pen: Pen, land: Cut, patch: Cut, share: number, colour: string, close: number): void {
    if (share <= 0) return;
    if (share >= 1) {
      land.each((part) => pen.fill(part, colour), close);
      return;
    }
    if (share !== this.#share) {
      this.#share = share;
      this.#level.trace(this.#where(), 1 - share);
    }
    patch.clear();
    if (this.#level.all) patch.fill();
    patch.add(this.#level.rings);
    // widened as the land itself is, so that nothing of the ground shows in the cracks between two pieces
    land.whole((all) => pen.within(all, () => pen.fill(patch.path, colour)), close);
  }
}
