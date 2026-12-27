import {
  type Angle,
  type Cell,
  fromPlan,
  leanOf,
  PLAN_ENDS,
  type Square,
  unbend,
  upIn,
  type Vec3,
  wideAt,
} from '@hkp/contract';
import { onPlane } from './grid.ts';

const RAD = Math.PI / 180;

/** Between which heights the ground lies, in metres. */
export interface Reach {
  readonly least: number;
  readonly most: number;
}

/** A part of the globe, in degrees. `east` can be more than 180, and `west` less than -180. */
interface Box {
  readonly west: number;
  readonly east: number;
  readonly south: number;
  readonly north: number;
}

/** The longitudes and latitudes of a cell. Below the first level they are never beyond those of its corners. */
function boxOf(c: Cell): Box {
  const [x, y] = upIn(c, 0.5, 0.5);
  const middle = Math.atan2(y, x) / RAD;
  const [lon, lat] = [[] as number[], [] as number[]];
  for (const [i, j] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ] as const) {
    const [a, b, z] = upIn(c, i, j);
    const flat = Math.hypot(a, b);
    lat.push(Math.atan2(z, flat) / RAD);
    // a pole has every longitude, so the other three corners decide
    if (flat > 1e-12) lon.push(((Math.atan2(b, a) / RAD - middle + 540) % 360) - 180);
  }
  return {
    ...{ west: middle + Math.min(...lon), east: middle + Math.max(...lon) },
    ...{ south: Math.min(...lat), north: Math.max(...lat) },
  };
}

const upAt = (lon: number, lat: number): Vec3 => {
  const flat = Math.cos(lat * RAD);
  return [flat * Math.cos(lon * RAD), flat * Math.sin(lon * RAD), Math.sin(lat * RAD)];
};

/**
 * The part of the ground that a square of the page shows. What stands high is seen farther away than it is, so the square
 * also shows ground from outside it. How far outside follows from how high that ground is.
 */
export class Patch {
  /** How many metres a dot in the middle of the square is wide. */
  readonly dot: number;
  readonly #west: number;
  readonly #east: number;
  readonly #north: number;
  readonly #south: number;
  /** How far ground is moved on the plan for each metre that it is high, at the equator. */
  readonly #move: readonly [x: number, y: number];

  /** `dots` is how many the square has along a side, and `edge` how many more it has round it. */
  constructor({ level, x, y }: Square, angle: Angle, radius: number, dots: number, edge: number) {
    const n = 2 ** level;
    const more = edge / dots;
    [this.#west, this.#east] = [(x - more) / n, (x + 1 + more) / n];
    [this.#north, this.#south] = [(y - more) / n, (y + 1 + more) / n];
    this.dot = wideAt(fromPlan(0, (y + 0.5) / n)[1], radius) / n / dots;
    const lean = leanOf(angle) / wideAt(0, radius);
    this.#move = [Math.sin(angle.turn * RAD) * lean, -Math.cos(angle.turn * RAD) * lean];
  }

  /**
   * Whether any ground of a cell can be seen in the square, if it lies between these heights. It never says no when there
   * is some, and hardly ever yes when there is none.
   */
  shows(cell: Cell, reach: Reach): boolean {
    // a whole side of the cube is too large to be worth asking
    if (cell.level === 0) return true;
    const box = boxOf(cell);
    const [low, high] = [Math.max(box.south, -PLAN_ENDS), Math.min(box.north, PLAN_ENDS)];
    if (low > high) return false;
    const ground = this.#ground(low, high, reach);
    // once along the sides of the square, and once along those of the cell, because the two are turned to each other
    return meets(ground, box) && crosses(ground, cell);
  }

  /** Where ground between two latitudes can lie that is seen in the square. */
  #ground(low: number, high: number, { least, most }: Reach): Box {
    // the plan is wider the farther from the equator, and so is every step on it
    const wide = [low, high, ...(low < 0 && high > 0 ? [0] : [])].map((lat) => 1 / Math.cos(lat * RAD));
    const far = [Math.min(...wide), Math.max(...wide)].flatMap((w) => [least * w, most * w]);
    const [near, away] = [Math.min(...far), Math.max(...far)];
    const [x, y] = this.#move.map(
      (m) => [Math.min(m * near, m * away), Math.max(m * near, m * away)] as const,
    );
    const [west, north] = fromPlan(this.#west - x![1], this.#north - y![1]);
    const [east, south] = fromPlan(this.#east - x![0], this.#south - y![0]);
    return { west, east, south, north };
  }
}

/** Whether two parts of the globe have a place in common. Longitudes go round. */
function meets(a: Box, b: Box): boolean {
  if (a.south > b.north || a.north < b.south) return false;
  const turn = 360 * Math.ceil((a.west - b.east) / 360);
  return b.west + turn <= a.east;
}

/** The middle of the four sides of the cube that go round the equator. The other two are those of the poles. */
const MIDDLES: readonly (number | undefined)[] = [0, 90, undefined, 180, -90, undefined];

/**
 * Whether a part of the globe reaches between the four edges of a cell. How far it reaches on the side of the cube is
 * decided at its corners, and where it crosses a quarter of the globe.
 */
function crosses({ west, east, south, north }: Box, cell: Cell): boolean {
  const middle = MIDDLES[cell.face];
  const parts: (readonly [west: number, east: number, south: number, north: number])[] = [];
  // a side ends at 45 degrees from its middle, and that of a pole at 35 degrees from the equator
  if (middle !== undefined) {
    // the page goes on beyond the edge of the plan, so a longitude can be round the globe more than once
    for (let m = middle + 360 * Math.ceil((west - 46 - middle) / 360); m - 46 <= east; m += 360)
      parts.push([Math.max(west, m - 46), Math.min(east, m + 46), south, north]);
  } else if (cell.face === 2) parts.push([west, east, Math.max(south, 34), north]);
  else parts.push([west, east, south, Math.min(north, -34)]);
  const n = 2 ** cell.level;
  return parts.some(([w, e, s, t]) => {
    if (w > e || s > t) return false;
    const lons = [w, e];
    for (let q = Math.ceil(w / 90) * 90; q < e && lons.length < 7; q += 90) lons.push(q);
    const spots = lons.flatMap((lon) => [s, t].map((lat) => onPlane(cell.face, upAt(lon, lat))));
    const reaches = (side: 0 | 1, at: number): boolean => {
      const all = spots.map((p) => unbend(p[side]) * n);
      return Math.min(...all) <= at + 1 && Math.max(...all) >= at;
    };
    return reaches(0, cell.x) && reaches(1, cell.y);
  });
}
