import { clamp, DEGREE, Rings, rough, towards } from '@hkp/engine';

/** So many corners round a pole, and as many places for a stroke. */
const CORNERS = 256;
const HALF = Math.PI / 2;

const edge = rough(5177, 0.42, 3, 0.55);

/**
 * Ice that spreads from a pole. Its edge wanders in and out by a few degrees, and always in the same way, so that it can be
 * followed as it comes nearer and goes back.
 */
export class Cap {
  readonly rings = new Rings();
  readonly pole: 1 | -1;
  /** The latitude the ice has come to, without its sign. 90 is no ice, and at 0 there is no sea left between the two poles. */
  reach = 90;
  /** How far the edge wanders to each side of that, in degrees. */
  wander = 0;

  constructor(pole: 1 | -1) {
    this.pole = pole;
  }

  get none(): boolean {
    return this.reach >= 89.5;
  }

  /** Whether more than half of the globe lies under it, so that its ring runs round what is left open. */
  get most(): boolean {
    return !this.none && this.rings.sides[0] === -1;
  }

  /** The nearest and the furthest from the pole that the edge comes, as latitudes in radians without a sign. */
  get inner(): number {
    return (this.reach + this.wander - this.#over) * DEGREE;
  }
  get outer(): number {
    return (this.reach - this.wander - this.#over) * DEGREE;
  }

  /** Bring the edge to a latitude. A small cap has no room to wander far. */
  to(reach: number, wander = 7): this {
    const off = Math.min(wander, (90 - reach) * 0.35);
    if (reach === this.reach && off === this.wander) return this;
    this.reach = reach;
    this.wander = off;
    this.rings.clear();
    if (this.none) return this;
    const { pole } = this;
    for (let i = 0; i < CORNERS; i++) {
      const lon = (pole * i * 2 * Math.PI) / CORNERS;
      const [x, y, z] = towards(lon, pole * clamp(reach, 0, 88) * DEGREE);
      const out = clamp(1.7 * edge(x, y, z + pole), -1, 1) * off;
      const lat = clamp((reach - this.#over + out) * DEGREE, -HALF + 0.05, HALF);
      const [a, b, c] = towards(lon, pole * lat);
      this.rings.push(a, b, c);
    }
    this.rings.close();
    return this;
  }

  /** At the equator the edges of the two caps have to pass each other for the last of the sea to close. */
  get #over(): number {
    return 9 * (1 - clamp(this.reach / 40)) ** 2;
  }
}
