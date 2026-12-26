import type { Mesh } from './mesh.ts';
import { Rings } from './rings.ts';

/**
 * The line along which something that has a value everywhere passes a level: the shore of a sea that rises, the edge of ice
 * that spreads. It is traced afresh at every moment, so basins fill, meet and leave islands, and nothing has to say so.
 */
export class Level {
  readonly mesh: Mesh;
  /** The rings of the last level that was traced, each with what is above the level on its left. */
  readonly rings = new Rings();
  /**
   * Whether what is above the level goes all the way round, so that the rings only take pieces out of it. When there is no
   * ring at all it says whether everything is above.
   */
  all = false;
  /** How much of the globe is above the level, from 0 to 1. */
  share = 0;
  /**
   * For each corner of the rings, the side of the mesh that it lies on. A corner moves along its side as the level changes, so
   * a mark that belongs to a side stays with it.
   */
  sides = new Int32Array(1024);
  /** How far along that side it has got, from 0 to 1. */
  shares = new Float32Array(1024);
  /** For each corner, the triangle that the line crosses on its way to the next. */
  triangles = new Int32Array(1024);
  readonly #above: Uint8Array;
  readonly #seen: Uint8Array;

  constructor(mesh: Mesh) {
    this.mesh = mesh;
    this.#above = new Uint8Array(mesh.size);
    this.#seen = new Uint8Array(mesh.corners.length / 3);
  }

  /** `values` has one number for each point of the mesh. */
  trace(values: ArrayLike<number>, level: number): this {
    const { mesh, rings } = this;
    const { corners, beside } = mesh;
    const above = this.#above;
    const seen = this.#seen;
    let count = 0;
    for (let i = 0; i < mesh.size; i++) {
      const is = values[i]! > level ? 1 : 0;
      above[i] = is;
      count += is;
    }
    this.share = count / mesh.size;
    rings.clear();
    this.all = count === mesh.size;
    if (count === 0 || this.all) return this;

    seen.fill(0);
    const triangles = corners.length / 3;
    for (let t = 0; t < triangles; t++) {
      if (seen[t]) continue;
      const p = t * 3;
      const sum = above[corners[p]!]! + above[corners[p + 1]!]! + above[corners[p + 2]!]!;
      if (sum === 0 || sum === 3) continue;
      // follow the line from triangle to triangle until it comes back to this one
      let at = t;
      do {
        seen[at] = 1;
        const side = this.#wayOut(at);
        this.#corner(side, values, level);
        at = Math.floor(beside[side]! / 3);
        this.triangles[rings.corners - 1] = at;
      } while (at !== t);
      rings.close();
    }
    // Lakes take away from what is inside, and islands add to it. Whatever is left over goes all the way round.
    this.all = Math.round(this.share - rings.enclosed) > 0;
    return this;
  }

  /** The side by which the line leaves a triangle, with what is above on its left. */
  #wayOut(t: number): number {
    const { corners } = this.mesh;
    const above = this.#above;
    for (let i = 0; i < 3; i++) {
      const a = above[corners[t * 3 + i]!];
      const b = above[corners[t * 3 + (i === 2 ? 0 : i + 1)]!];
      if (!a && b) return t * 3 + i;
    }
    throw new Error('A line has come into a triangle that it does not cross.');
  }

  #corner(side: number, values: ArrayLike<number>, level: number): void {
    const { points, corners, beside } = this.mesh;
    const first = corners[side]!;
    const second = corners[side % 3 === 2 ? side - 2 : side + 1]!;
    // from the same end whichever triangle asks, so that the last figure is the same too
    const a = Math.min(first, second);
    const b = Math.max(first, second);
    const u = (level - values[a]!) / (values[b]! - values[a]!);
    const p = a * 3;
    const q = b * 3;
    const x = points[p]! + (points[q]! - points[p]!) * u;
    const y = points[p + 1]! + (points[q + 1]! - points[p + 1]!) * u;
    const z = points[p + 2]! + (points[q + 2]! - points[p + 2]!) * u;
    const length = Math.sqrt(x * x + y * y + z * z);
    const at = this.rings.corners;
    if (at === this.sides.length) {
      const larger = new Int32Array(at * 2);
      larger.set(this.sides);
      this.sides = larger;
      const shares = new Float32Array(at * 2);
      shares.set(this.shares);
      this.shares = shares;
      const crossed = new Int32Array(at * 2);
      crossed.set(this.triangles);
      this.triangles = crossed;
    }
    this.sides[at] = Math.min(side, beside[side]!);
    this.shares[at] = u;
    this.rings.push(x / length, y / length, z / length);
  }
}
