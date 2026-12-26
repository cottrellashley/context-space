import type { Sheet, Trace } from '../draw/pen.ts';
import { rowsAfter, rowsOf, type Turn, turnAbout, turnAfter, UNTURNED } from './turn.ts';
import type { Vec } from './vector.ts';

const HALF = Math.PI / 2;
/** The back of a flat map is cut along a line. It is given this much width, so that a ring which crosses it does so twice. */
const SEAM = 1e-6;
/** Flatter than this it is flat, and the sums below would lose their last figures. */
const FLAT = 1e-3;

/** From the directions of the Earth to those of the eye, while the place at 0, 0 faces it. */
const FACING = new Float64Array([0, 1, 0, 0, 0, 1, 1, 0, 0]);

/** The turning that brings a place to the middle, with north leaning over to the right by an angle. In radians. */
export const facing = (lon: number, lat: number, lean = 0): Turn =>
  turnAfter(turnAbout([0, 0, 1], -lean), turnAfter(turnAbout([1, 0, 0], lat), turnAbout([0, 1, 0], -lon)));

/** Half the width and half the height of the picture, for a globe with a radius of one. */
export const extentOf = (round: number): readonly [width: number, height: number] =>
  round < FLAT
    ? [Math.PI, HALF]
    : [round >= 0.5 ? 1 / round : Math.sin(round * Math.PI) / round, Math.sin(round * HALF) / round];

/**
 * The globe on the page, from a ball to a flat map in one sweep.
 *
 * It is as if the skin of the globe were laid on a larger and larger ball, until the ball is so large that the skin on it is
 * flat. With λ and φ the longitude and latitude as the eye has them, and k for how round it still is, a place lands at
 * x = cos(kφ) sin(kλ) / k and y = sin(kφ) / k. At 1 that is a globe seen from far away, and at 0 it is the plain map. Points,
 * coasts and engraved lines all go through the same sum, so everything unrolls together.
 *
 * The eye has directions of its own: x to the right, y up, and z out of the page. The page is in the units of a drawing.
 */
export class Globe {
  /** Turns the directions of the Earth into those of the eye: three rows of three. */
  readonly eye = new Float64Array(9);
  /** The turning it was given. */
  turn: Turn = UNTURNED;
  /** 1 is a globe and 0 is a flat map. */
  round = 1;
  /** The radius of the globe, and on a flat map the length of one radian. */
  size = 0.5;
  /** How far round to each side can be seen, as a longitude from the middle. */
  reach = HALF;
  /** Where the last direction landed that was asked about. */
  x = 0;
  y = 0;
  /** How far towards the eye it is: 1 in the middle of the globe, 0 at its edge, and less than nothing behind. */
  z = 0;
  readonly #rows = new Float64Array(9);

  constructor() {
    this.set(UNTURNED);
  }

  set(turn: Turn, round = 1, size = 0.5): this {
    rowsAfter(rowsOf(turn, this.#rows), FACING, this.eye);
    this.turn = turn;
    this.round = round;
    this.size = size;
    this.reach = Math.min(Math.PI - SEAM, HALF / Math.max(round, FLAT));
    return this;
  }

  /** Where a direction of the Earth lands: read `x` and `y`. Says whether it can be seen. */
  see(v: ArrayLike<number>, from = 0): boolean {
    const m = this.eye;
    const a = v[from]!;
    const b = v[from + 1]!;
    const c = v[from + 2]!;
    const x = m[0]! * a + m[1]! * b + m[2]! * c;
    const y = m[3]! * a + m[4]! * b + m[5]! * c;
    const z = m[6]! * a + m[7]! * b + m[8]! * c;
    this.lay(x, y, z);
    return this.round >= 1 ? z >= 0 : Math.abs(Math.atan2(x, z)) <= this.reach;
  }

  /** The same for a direction as the eye has it. */
  lay(x: number, y: number, z: number): void {
    const { round: k, size } = this;
    this.z = z;
    if (k >= 1) {
      this.x = size * x;
      this.y = -size * y;
      return;
    }
    const lon = Math.atan2(x, z);
    const lat = Math.asin(Math.max(-1, Math.min(1, y)));
    if (k < FLAT) {
      this.x = size * lon;
      this.y = -size * lat;
      return;
    }
    this.x = (size * Math.cos(k * lat) * Math.sin(k * lon)) / k;
    this.y = (-size * Math.sin(k * lat)) / k;
  }

  /** The direction of the Earth that is drawn at a point of the page, or nothing where the page is bare. */
  find(x: number, y: number): Vec | undefined {
    const { round: k, size, eye: m } = this;
    const up = (-y / size) * (k < FLAT ? 1 : k);
    const lat = k < FLAT ? up : Math.asin(up) / k;
    // the arcsine of more than 1 is not a number, and fails this test as it should
    if (!(Math.abs(lat) <= HALF)) return undefined;
    const across = k < FLAT ? x / size : ((x / size) * k) / Math.cos(k * lat);
    const lon = k < FLAT ? across : Math.asin(across) / k;
    if (!(Math.abs(lon) <= this.reach + SEAM)) return undefined;
    const c = Math.cos(lat);
    const [a, b, d] = [c * Math.sin(lon), Math.sin(lat), c * Math.cos(lon)];
    return [
      m[0]! * a + m[3]! * b + m[6]! * d,
      m[1]! * a + m[4]! * b + m[7]! * d,
      m[2]! * a + m[5]! * b + m[8]! * d,
    ];
  }

  // ---------------------------------------------------------------------------------------- the edge of what can be seen

  /**
   * The edge is one closed loop, and a place on it is a number: from 0 at the foot of the right side up to π at its head, and
   * on from there down the left side to 2π. Growing numbers go counterclockwise. While the globe is round the heads of the
   * two sides are one point. Once it is not, the pole between them is drawn out into a line.
   *
   * This traces the edge from a place on it, by so much further, or back if that is less than nothing.
   */
  rim(to: Sheet, from: number, by: number): void {
    const { round: k, size } = this;
    const flat = k < 0.01;
    const wide = k < FLAT ? size * this.reach : (size * Math.sin(k * this.reach)) / k;
    const tall = flat ? 0 : size / k;
    const way = by < 0 ? -1 : 1;
    let left = Math.abs(by);
    let at = from - Math.floor(from / (2 * Math.PI)) * 2 * Math.PI;
    if (way < 0 && at === 0) {
      at = 2 * Math.PI;
      // from the foot of the right side back to the foot of the left one
      if (k < 1) this.#side(to, false, -HALF, wide);
    }
    while (left > 1e-12) {
      const right = way > 0 ? at < Math.PI : at <= Math.PI;
      const end = way > 0 ? (right ? Math.PI : 2 * Math.PI) : right ? 0 : Math.PI;
      const step = Math.min(left, Math.abs(end - at));
      const next = step < left ? end : at + way * step;
      const [a, b] = right ? [at - HALF, next - HALF] : [3 * HALF - at, 3 * HALF - next];
      if (flat) this.#side(to, right, b, wide);
      else if (right) to.ellipse(0, 0, wide, tall, 0, -k * a, -k * b, way > 0);
      else to.ellipse(0, 0, wide, tall, 0, Math.PI + k * a, Math.PI + k * b, way > 0);
      left -= step;
      at = next;
      if (left > 1e-12) {
        // over the pole, or under the other one, to the opposite side
        if (k < 1) this.#side(to, !right, b, wide);
        if (way > 0 && at >= 2 * Math.PI) at = 0;
        if (way < 0 && at <= 0) at = 2 * Math.PI;
      }
    }
  }

  #side(to: Sheet, right: boolean, lat: number, wide: number): void {
    const { round: k, size } = this;
    const x = wide * Math.cos(k * lat);
    to.lineTo(right ? x : -x, k < FLAT ? -size * lat : (-size * Math.sin(k * lat)) / k);
  }

  /** The whole of the edge, which is the outline of the globe or the frame of the map. */
  readonly outline: Trace = (to) => {
    const { round: k, size } = this;
    if (k >= 1) {
      to.moveTo(size, 0);
      to.arc(0, 0, size, 0, -2 * Math.PI, true);
    } else {
      const wide = k < FLAT ? size * this.reach : (size * Math.sin(k * this.reach)) / k;
      to.moveTo(wide * Math.cos(k * HALF), k < FLAT ? size * HALF : (size * Math.sin(k * HALF)) / k);
      this.rim(to, 0, 2 * Math.PI);
    }
    to.closePath();
  };
}
