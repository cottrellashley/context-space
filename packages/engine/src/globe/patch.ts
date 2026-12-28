import { type Cell, cellName, childrenOf, lonLatOf, onGlobe, onPlan, upIn } from '@hkp/contract';
import { clamp } from '../maths.ts';

/** Four spots along a side, from -1 to 1, and what each adds to the parts of a cubic that goes through all of them. */
const ALONG = [-1, -1 / 3, 1 / 3, 1] as const;
const ADDS = [
  [-1, 1, 9, -9],
  [9, -27, -9, 27],
  [9, 27, -9, -27],
  [-1, -1, 9, 9],
].map((row) => row.map((v) => v / 16));

/** The plan has no end towards the poles, so it is cut off a little beyond what is ever shown of it. */
const LAST = 88;

/** So many numbers tell of each spot. */
export const EACH = 8;
/** Which of the nine spots is the middle. */
export const MIDDLE = 4;

/**
 * How a cell of a globe lies on the ball and on the plan. It is worked out once for each cell.
 *
 * A chip counts in 32 bits, and that is not enough to say where a stone lies on the Earth. So it is told how far a spot lies
 * from the middle of its cell, by a cubic in both directions, and two cells that lie beside each other agree on their edge.
 * A cubic does not bend like a ball. On the second level it is off by a quarter of the way from one number of a tile to the
 * next, and on each level after that by a sixteenth of what it was before. Coarser cells are never drawn.
 */
export class Patch {
  readonly cell: Cell;
  readonly name: string;
  /** The cell that holds this one. */
  readonly over: Patch | undefined;
  /**
   * Three by three spots from corner to corner. For each: three numbers for the way that is up, three for where it is on the
   * ball, in metres from the middle of the globe, and two for where it is on the plan.
   */
  readonly spots = new Float64Array(9 * EACH);
  /** 16 times x, y and z on the ball in metres and x on the plan, and then 16 times y on the plan, all from the middle. */
  readonly cubic = new Float32Array(16 * 5);
  readonly #radii: readonly [number, number];
  #kids?: readonly Patch[] | undefined;

  constructor(cell: Cell, radii: readonly [number, number], over?: Patch) {
    this.cell = cell;
    this.name = cellName(cell);
    this.over = over;
    this.#radii = radii;
    const middle = this.#spot(0.5, 0.5);
    for (let k = 0; k < 9; k++)
      this.spots.set(this.#spot((k % 3) / 2, Math.floor(k / 3) / 2, middle[6]), k * EACH);
    const sums = new Float64Array(16 * 5);
    for (const [n, v] of ALONG.entries())
      for (const [k, u] of ALONG.entries()) {
        const spot = this.#spot((u + 1) / 2, (v + 1) / 2, middle[6]);
        for (let l = 0; l < 4; l++)
          for (let m = 0; m < 4; m++) {
            const adds = ADDS[k]![m]! * ADDS[n]![l]!;
            for (let c = 0; c < 4; c++) sums[(l * 4 + m) * 4 + c]! += adds * (spot[3 + c]! - middle[3 + c]!);
            sums[64 + l * 4 + m]! += adds * (spot[7]! - middle[7]!);
          }
      }
    this.cubic.set(sums);
  }

  /** `near` is where another spot of the cell is on the plan. The plan goes round, and all of a cell lies on one side. */
  #spot(s: number, t: number, near?: number): readonly number[] {
    const up = upIn(this.cell, s, t);
    const [lon, lat] = lonLatOf(up);
    const [x, y] = onPlan(lon, clamp(lat, -LAST, LAST));
    const round = near === undefined ? 0 : Math.round(near - x);
    return [...up, ...onGlobe(up, this.#radii), x + round, y];
  }

  /** The four cells in it. */
  get kids(): readonly Patch[] {
    this.#kids ??= childrenOf(this.cell).map((c) => new Patch(c, this.#radii, this));
    return this.#kids;
  }

  /** Lets go of all that is known of the cells in it. */
  forget(): void {
    this.#kids = undefined;
  }

  /** Where a spot is, going by the cubic: x, y and z on the ball, and x and y on the plan, all from the middle. */
  at(s: number, t: number): readonly number[] {
    const [u, v] = [s * 2 - 1, t * 2 - 1];
    const out = [0, 0, 0, 0, 0];
    for (let l = 0; l < 4; l++)
      for (let m = 0; m < 4; m++) {
        const k = u ** m * v ** l;
        for (let c = 0; c < 4; c++) out[c]! += k * this.cubic[(l * 4 + m) * 4 + c]!;
        out[4]! += k * this.cubic[64 + l * 4 + m]!;
      }
    return out;
  }
}

/** The six cells that hold all others. */
export const topsOf = (radii: readonly [number, number]): readonly Patch[] =>
  [0, 1, 2, 3, 4, 5].map((face) => new Patch({ face, level: 0, x: 0, y: 0 }, radii));
