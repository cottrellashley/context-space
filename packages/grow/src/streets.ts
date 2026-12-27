import { type Frame, inFrame, outOf, type Vec } from './cells.ts';
import type { Streets } from './rules.ts';

/** Where something is among the streets: which plot, how far into it from the street, or on the street itself. */
export interface Spot {
  readonly column: number;
  readonly row: number;
  /** Metres from the edge of the street into the plot, and along the front of it. */
  readonly deep: number;
  readonly along: number;
  readonly street: boolean;
}

/**
 * Some blocks have no houses, so that there is a square: room for a market, a garden, or one great building. In a block that is
 * longer or deeper than so many metres that is only a part of it, the middle of its front. Where a block is not even so deep as
 * the last of these, two of them make one square, with the street between them.
 */
const [LONG, DEEP, SHALLOW] = [90, 100, 50];
/** How many places for a square there are on a square kilometre of a town. */
export const placesIn = ({ block, street }: Streets): number =>
  1e6 / ((block[0] + street) * (block[1] + street) * (block[1] < SHALLOW ? 2 : 1));

/** The plan of a town: streets that cross, and between them blocks of plots, two rows to a block, back to back. */
export class Plan {
  readonly #plan: Streets;
  readonly #frame: Frame;
  readonly #radius: number;
  readonly #cos: number;
  readonly #sin: number;
  /** From one street to the next, both ways, and how many plots there are along a block. */
  readonly #over: number;
  readonly #up: number;
  readonly #plots: number;
  /** How many metres each way one plot takes up on average, with its part of the streets. */
  readonly wide: number;
  /** How long and how deep a square is, and how many blocks deep. */
  readonly long: number;
  readonly deep: number;
  readonly #blocks: 1 | 2;
  /**
   * The side of a square that a great building stands at, counted in quarter turns from the way that the streets run. It is the
   * one that is furthest north, so the front looks south as far as it can.
   */
  readonly side: number;

  constructor(plan: Streets, frame: Frame, radius: number, turn = plan.turn) {
    [this.#plan, this.#frame, this.#radius] = [plan, frame, radius];
    [this.#cos, this.#sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
    this.#plots = Math.max(1, Math.round(plan.block[0] / plan.plot[0]));
    [this.#over, this.#up] = [plan.block[0] + plan.street, plan.block[1] + plan.street];
    this.wide = Math.sqrt((this.#over * this.#up) / (2 * this.#plots));
    const [long, deep] = plan.block;
    this.#blocks = deep < SHALLOW ? 2 : 1;
    this.long = Math.min(long, LONG);
    this.deep = this.#blocks > 1 ? deep + this.#up : deep > DEEP ? Math.min(deep, 1.4 * LONG) / 2 : deep;
    // the four sides lie at the angle of the streets, and a quarter, a half and three quarters of a turn on
    const north = [this.#sin, this.#cos, -this.#sin, -this.#cos];
    this.side = north.indexOf(Math.max(...north));
  }
  /** The numbers of the piece of the town at some metres along and across that can have a square. */
  block(x: number, y: number): readonly [a: number, b: number] {
    return [Math.floor(x / this.#over), Math.floor(y / (this.#up * this.#blocks))];
  }
  /** The middle of the square there, in metres along and across. */
  middle(a: number, b: number): readonly [x: number, y: number] {
    const { street, block } = this.#plan;
    return [a * this.#over + street + block[0] / 2, b * this.#up * this.#blocks + street + this.deep / 2];
  }
  /** The numbers of the piece that a plot is in. */
  home(column: number, row: number): readonly [a: number, b: number] {
    return [Math.floor(column / this.#plots), Math.floor(row / (2 * this.#blocks))];
  }
  /** Whether a plot would be on the square of its piece. */
  opens(column: number, row: number): boolean {
    if (row & 1 && this.deep < this.#plan.block[1]) return false;
    const n = column - Math.floor(column / this.#plots) * this.#plots;
    return Math.abs((n + 0.5) / this.#plots - 0.5) * this.#plan.block[0] < this.long / 2;
  }
  /** Which way the streets run, in radians from east to north. */
  get turn(): number {
    return Math.atan2(this.#sin, this.#cos);
  }
  /** A point in metres along the streets and across them. */
  on(p: Vec): readonly [number, number] {
    const [x, y] = inFrame(this.#frame, p, this.#radius);
    return [x * this.#cos + y * this.#sin, y * this.#cos - x * this.#sin];
  }
  off(x: number, y: number): Vec {
    return outOf(this.#frame, x * this.#cos - y * this.#sin, x * this.#sin + y * this.#cos, this.#radius);
  }
  /** The numbers of the plots at some metres along and across, with their fractions. */
  number(x: number, y: number): readonly [column: number, row: number] {
    return [(x / this.#over) * this.#plots, (y / this.#up) * 2];
  }
  /** Where the middle of a house is that stands at the front of its plot, and which way its front looks. */
  house(
    column: number,
    row: number,
    deep: number,
  ): { readonly x: number; readonly y: number; readonly back: boolean } {
    const { street, block, plot } = this.#plan;
    const [bx, by] = [Math.floor(column / this.#plots), Math.floor(row / 2)];
    const back = (row & 1) === 1;
    const x = bx * this.#over + street + (column - bx * this.#plots + 0.5) * (block[0] / this.#plots);
    const in_ = Math.min(deep, plot[1]) / 2;
    return { x, y: by * this.#up + street + (back ? block[1] - in_ : in_), back };
  }
  /** What is at some metres along and across. */
  spot(x: number, y: number): Spot {
    const { street, block } = this.#plan;
    const [bx, by] = [Math.floor(x / this.#over), Math.floor(y / this.#up)];
    const [fx, fy] = [x - bx * this.#over - street, y - by * this.#up - street];
    const each = block[0] / this.#plots;
    const back = fy > block[1] / 2;
    const n = Math.min(this.#plots - 1, Math.max(0, Math.floor(fx / each)));
    return {
      ...{ column: bx * this.#plots + n, row: by * 2 + +back, street: fx < 0 || fy < 0 },
      ...{ deep: back ? block[1] - fy : fy, along: fx - n * each },
    };
  }
  /** The nearest place on a street that runs along, for whoever walks there. */
  walk(x: number, y: number, side: number): readonly [number, number] {
    const by = Math.round(y / this.#up);
    return [x, by * this.#up + this.#plan.street * (0.15 + 0.7 * side)];
  }
}
