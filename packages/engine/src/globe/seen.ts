import { sideOf, TILE_STEPS, type Vec3 } from '@hkp/contract';
import { dot, long, type Pose } from '../maths.ts';
import type { Room } from '../where/room.ts';
import { EACH, MIDDLE, type Patch } from './patch.ts';

/** Who looks at a globe, and how. A line of sight is told by what it takes to get from the room to the picture. */
export interface Sight {
  /** To the right and up on the picture, from -1 to 1, each with what has to be added. */
  readonly x: readonly [...Vec3, number];
  readonly y: readonly [...Vec3, number];
  /** The way it looks, and 1 over the distance of the eye from the middle of the room, or 0 if there is none. */
  readonly toward: Vec3;
  readonly near: number;
  /**
   * Ground that is seen at a slant can be coarser, because more of it lies under a pixel. This is the cosine from which on it
   * does not get coarser any more.
   */
  readonly least: number;
  /** Only the shape of things counts, as for their shade. What is finer than the net is then never asked for. */
  readonly shape?: boolean;
}

/** How a globe lies in a room. */
export interface Lies {
  readonly room: Room;
  readonly globe: Pose;
  /** How far it has become a page. Only the globe that the room stands on ever does. */
  readonly flat: number;
  /** Its radius at the equator, in metres. */
  readonly radius: number;
}

/** The lowest and the highest that the ground can be in a cell, in metres, or nothing if that is not known. */
export type Range = readonly [low: number, high: number];

export const sightOf = (r: Room): Sight => ({
  x: [r.right[0] * r.wide, r.right[1] * r.wide, r.right[2] * r.wide, 0],
  y: [r.up[0] * r.high, r.up[1] * r.high, r.up[2] * r.high, 0],
  ...{ toward: r.toward, near: r.near, least: 0.05 },
});

type Row = readonly [number, number, number, number];

/** The numbers that take a spot of a cell to the room. They are the same for all cells, so they are worked out once. */
export class Lay {
  readonly lies: Lies;
  /** From the ball to the room, a row for each number that comes out. */
  readonly rows: readonly [Row, Row, Row];
  /** 1 of the plan in the room, and where the room is on the plan. */
  readonly wide: number;
  readonly own: readonly [number, number];
  /** The cosine of the latitude at which a metre on the plan is a metre. */
  readonly true_: number;

  constructor(lies: Lies) {
    this.lies = lies;
    const { at, axes, by } = lies.globe;
    const row = (k: number): Row => [axes[0][k]! * by, axes[1][k]! * by, axes[2][k]! * by, at[k]!];
    this.rows = [row(0), row(1), row(2)];
    const { globe, pose } = lies.room;
    this.wide = globe ? globe.wide / pose.by : 0;
    this.own = globe?.plan ?? [0, 0];
    this.true_ = Math.cos(((globe?.at[1] ?? 0) * Math.PI) / 180);
  }

  /** Where spot number `k` of a cell is on the ball, in the room, at a height of 0. */
  ball({ spots }: Patch, k: number, out: Float64Array | number[]): void {
    const s = k * EACH + 3;
    for (const [i, r] of this.rows.entries())
      out[i] = r[0] * spots[s]! + r[1] * spots[s + 1]! + r[2] * spots[s + 2]! + r[3];
  }

  /** The same on the page, in x and y. The page goes round, so the nearer way counts. */
  page({ spots }: Patch, k: number, out: Float64Array | number[]): void {
    const s = k * EACH + 6;
    const middle = spots[MIDDLE * EACH + 6]! - this.own[0];
    const east = spots[s]! - this.own[0] - Math.round(middle);
    out[0] = east * this.wide;
    out[1] = (this.own[1] - spots[s + 1]!) * this.wide;
  }
}

/** How many metres apart the numbers of a tile are, on a globe with this radius. */
export const grainOf = (level: number, radius: number): number => (sideOf(level) * radius) / TILE_STEPS;

/** A cell that is seen, and what is seen of it. */
export interface Found {
  readonly patch: Patch;
  /** How many metres of ground lie under a pixel where it is seen from closest by. */
  readonly step: number;
  /** How far its middle is from that of the picture. */
  readonly off: number;
}

/** No cell is ever coarser than this, because a larger one cannot be told as a cubic: see `patch.ts`. */
export const FIRST = 2;
/** None is ever finer than this. On the Earth its numbers are 2 mm apart. */
const LAST = 24;
const [P, Q] = [new Float64Array(3), new Float64Array(3)];

/**
 * The cells of a globe that somebody sees, each as fine as it takes for its numbers to lie about as close together as the
 * pixels there, from the middle of the picture out. What lies behind the horizon or beside the picture is left out. It never
 * leaves out what is seen, and may give a few cells that are not.
 *
 * `pixel` is how wide a pixel is at the middle of the room, in the room. `between` says how low and how high the ground of a
 * cell can be. If it does not know, what is known of the cell that holds it counts.
 */
export const cellsIn = (
  lay: Lay,
  sight: Sight,
  pixel: number,
  tops: readonly Patch[],
  all: Range,
  between: (patch: Patch) => Range | undefined = () => undefined,
): Found[] => {
  const { room, globe, flat, radius } = lay.lies;
  const { x, y, toward, near, least: slant } = sight;
  const [from, to] = [Math.min(all[0], 0), Math.max(all[1], 0)];
  const metres = room.pose.by;

  // which way the middle of what is seen lies from the middle of the globe, and how far round from there anything is seen
  let way: Vec3;
  let reach: number;
  if (flat > 0) {
    const { at } = room.globe!;
    const [lon, lat] = [(at[0] * Math.PI) / 180, (at[1] * Math.PI) / 180];
    way = [Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon), Math.sin(lat)];
    reach = (4 * metres + 8 * (to - from)) / radius;
  } else {
    const far = near > 0 ? 1 / near : 1e6;
    const off: Vec3 = [0, 1, 2].map((k) => -toward[k]! * far - globe.at[k]!) as unknown as Vec3;
    const away = long(off);
    way = [0, 1, 2].map((k) => dot(globe.axes[k]!, off) / away) as unknown as Vec3;
    reach =
      Math.acos(Math.min(1, (radius * globe.by) / Math.max(away, 1e-30))) + Math.acos(radius / (radius + to));
  }
  /** The least cosine of what may be seen, for a cell of each level: its corners can lie farther off than its spots. */
  const least = Array.from({ length: LAST + 1 }, (_, l) =>
    Math.cos(Math.min(Math.PI, reach + sideOf(l) * 0.45)),
  );

  let step = 0;
  let off = 0;
  /** Whether a cell is seen. If it is, `step` and `off` are those of the cell after that. */
  const shows = (patch: Patch, [low, high]: Range): boolean => {
    const {
      spots,
      cell: { level },
    } = patch;
    let most = -1;
    for (let k = 0; k < 9; k++) {
      const s = k * EACH;
      most = Math.max(most, spots[s]! * way[0] + spots[s + 1]! * way[1] + spots[s + 2]! * way[2]);
    }
    if (most < least[level]!) return false;
    const side = sideOf(level);
    // the closest spot of a cell can lie closer than any of the nine that are looked at
    const closer = near * side * radius * globe.by * 0.35;
    LOW.fill(Infinity);
    HIGH.fill(-Infinity);
    step = Infinity;
    off = 1e3;
    for (let k = 0; k < 9; k++) {
      const s = k * EACH;
      // where it is at a height of 0, and how far a metre up moves it
      const [ux, uy, uz] = [spots[s]!, spots[s + 1]!, spots[s + 2]!];
      let [px, py, pz, dx, dy, dz] = [0, 0, 0, 0, 0, 0];
      if (flat < 1) {
        lay.ball(patch, k, P);
        [px, py, pz] = [P[0]!, P[1]!, P[2]!];
        const [a, b, c] = lay.rows;
        dx = a[0] * ux + a[1] * uy + a[2] * uz;
        dy = b[0] * ux + b[1] * uy + b[2] * uz;
        dz = c[0] * ux + c[1] * uy + c[2] * uz;
      }
      if (flat > 0) {
        lay.page(patch, k, Q);
        const up = lay.true_ / Math.max(Math.hypot(ux, uy), 0.03) / metres;
        px += (Q[0]! - px) * flat;
        py += (Q[1]! - py) * flat;
        pz += (-room.globe!.at[2] / metres - pz) * flat;
        dx -= dx * flat;
        dy -= dy * flat;
        dz += (up - dz) * flat;
      }
      // how much ground lies under a pixel there, if its face is turned to the eye
      const [vx, vy, vz] = [px * near + toward[0], py * near + toward[1], pz * near + toward[2]];
      const facing = -(dx * vx + dy * vy + dz * vz) / (Math.hypot(dx, dy, dz) * Math.hypot(vx, vy, vz));
      const own = 1 + near * (px * toward[0] + py * toward[1] + pz * toward[2]) - closer;
      if (own < 1e-4) step = 0;
      else if (facing > 0) step = Math.min(step, pixel * metres * own * Math.max(facing, slant) ** -0.75);
      for (let e = 0; e < 2; e++) {
        const h = e ? high : low;
        const [ax, ay, az] = [px + dx * h, py + dy * h, pz + dz * h];
        const w = 1 + near * (ax * toward[0] + ay * toward[1] + az * toward[2]);
        const cx = ax * x[0] + ay * x[1] + az * x[2] + x[3];
        const cy = ax * y[0] + ay * y[1] + az * y[2] + y[3];
        for (let side_ = 0; side_ < 5; side_++) {
          // how far it lies within the left edge, the right one, the lower, the upper, and before the eye
          const v =
            side_ === 0 ? w + cx : side_ === 1 ? w - cx : side_ === 2 ? w + cy : side_ === 3 ? w - cy : w;
          if (v < LOW[side_]!) LOW[side_] = v;
          if (v > HIGH[side_]!) HIGH[side_] = v;
        }
        if (k === MIDDLE && w > 1e-3) off = Math.min(off, Math.hypot(cx, cy) / w);
      }
    }
    // all of it is turned away, and only its hills look over the horizon
    if (step === Infinity) step = pixel * metres * slant ** -0.75;
    if (level < 2) return true;
    // all of it lies beyond one of the edges. Between two spots the ground bends out a little
    for (let k = 0; k < 5; k++) if (HIGH[k]! + (HIGH[k]! - LOW[k]!) * side * 0.15 < 0) return false;
    return true;
  };

  const out: Found[] = [];
  // level by level, so that if there are too many, all of them are a little too coarse
  let next: (readonly [Patch, Range])[] = tops.map((patch) => [patch, all]);
  while (next.length) {
    const enough = out.length + next.length > MOST;
    const kids: (readonly [Patch, Range])[] = [];
    for (const [patch, range] of next) {
      const own = between(patch) ?? range;
      if (!shows(patch, own)) continue;
      const { level } = patch.cell;
      // `grain_of` in the shader rounds in the same way
      const fine = level >= FIRST && (enough || grainOf(level, radius) <= step * Math.SQRT2);
      if (fine || level >= LAST) out.push({ patch, step, off });
      else for (const kid of patch.kids) kids.push([kid, own]);
    }
    next = kids;
  }
  return out.sort((a, b) => a.off - b.off);
};
/** How far a cell lies within each edge of the picture: the least and the most of it. */
const [LOW, HIGH] = [new Float64Array(5), new Float64Array(5)];
/** There are never more cells than about so many. A picture as large as a screen with 4K takes some three hundred. */
const MOST = 1024;
