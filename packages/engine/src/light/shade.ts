/** The two pictures of the shade: what the lamp sees, and what is seen from straight above. */
import type { Vec3 } from '@hkp/contract';
import type { Sight } from '../globe/seen.ts';
import { add, dot, less, long, times, unit } from '../maths.ts';
import type { Room } from '../where/room.ts';

/** How many dots a picture of the shade is wide. */
export const SHADE = 2048;

/** What the pictures of the shade have to hold, told in the room. */
export type Shaded = (
  | {
      /** A box round the middle: half its width and depth on the ground, and how low and how high things stand there. */
      readonly half: readonly [number, number];
      readonly low: number;
      readonly high: number;
    }
  | {
      /** Spots all round it. */
      readonly spots: readonly Vec3[];
    }
) & {
  /** Something that stands still. The dots of the pictures keep their place on it, so the edge of a shadow never crawls. */
  readonly on?: Vec3;
};

/** One of the two: how it is taken, and how wide a dot of it is. */
export interface Shade {
  readonly matrix: readonly number[];
  readonly dot: number;
  readonly sight: Sight;
}

const spotsOf = (shaded: Shaded): readonly Vec3[] => {
  if ('spots' in shaded) return shaded.spots;
  const {
    half: [w, d],
    low,
    high,
  } = shaded;
  return [low, high].flatMap((h) => [-w, w].flatMap((a) => [-d, d].map((b): Vec3 => [a, b, h])));
};

/**
 * How a lamp that stands in this direction sees what is on the picture. No dot is lost on what nobody sees. `metres` is how
 * long 1 of the room is.
 */
export const shadeOf = (sun: Vec3, shaded: Shaded, metres: number): Shade => {
  const { on = [0, 0, 0] } = shaded;
  const spots = spotsOf(shaded);
  const z = unit(sun);
  const level = Math.hypot(z[0], z[1]);
  const x: Vec3 = level < 1e-6 ? [1, 0, 0] : [-z[1] / level, z[0] / level, 0];
  const y: Vec3 = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const along = (axis: Vec3) => {
    const all = spots.map((p) => dot(p, axis));
    return [Math.min(...all), Math.max(...all)] as const;
  };
  const rows = [x, y].map((axis) => {
    const [least, most] = along(axis);
    // it is so many metres wide, in steps. So a dot is as large as before while somebody comes closer
    const size = 2 ** (Math.ceil(Math.log2((most - least) * 1.05 * metres) * 4) / 4) / metres;
    const step = size / SHADE;
    // a whole number of dots from what stands still
    const own = dot(on, axis);
    const mid = own + Math.round(((least + most) / 2 - own) / step) * step;
    return { row: [...axis.map((v) => (v * 2) / size), (-mid * 2) / size], step };
  });
  // what stands closer to the lamp than all of this is put at its near end, so it throws its shadow all the same
  const [far, near] = along(z);
  const deep = (near - far) * 1.1 + 4 * Math.max(rows[0]!.step, rows[1]!.step);
  const last = [z[0] / deep, z[1] / deep, z[2] / deep, 0.5 - (near + far) / 2 / deep];
  const all = [rows[0]!.row, rows[1]!.row, last, [0, 0, 0, 1]];
  const [across, up] = rows.map(({ row }) => row as unknown as [...Vec3, number]);
  return {
    matrix: [0, 1, 2, 3].flatMap((c) => all.map((row) => row[c]!)),
    dot: Math.max(rows[0]!.step, rows[1]!.step),
    sight: { x: across!, y: up!, toward: [-z[0], -z[1], -z[2]], near: 0, least: 0.3, shape: true },
  };
};

/** Puts every spot beside a picture of the shade, where nothing is ever shaded. */
export const NOWHERE = [...new Array<number>(12).fill(0), 2, 2, 0, 1] as const;

/** So many lines of sight each way are followed to where they meet a ball. */
const LINES = 7;

/**
 * Spots all round the part of a ball that is on the picture. Its middle and its radius are told in the room, and `high` is how
 * far its hills stand out.
 */
export const seenOn = (room: Room, middle: Vec3, radius: number, high = 0): readonly Vec3[] => {
  const { right, up, toward, near } = room;
  const out: Vec3[] = [];
  for (let i = 0; i < LINES * LINES; i++) {
    const [sx, sy] = [i % LINES, Math.floor(i / LINES)].map((k) => (2 * k) / (LINES - 1) - 1);
    // where the line goes through the plane of the middle, and which way it runs
    const on = add(times(right, sx! / room.wide), times(up, sy! / room.high));
    const way = unit(add(toward, times(on, near)));
    const from = less(on, middle);
    const back = dot(from, way);
    const beside = add(from, times(way, -back));
    const deep = radius * radius - dot(beside, beside);
    // a line that goes past it counts for the edge that lies closest to it
    const spot = deep > 0 ? add(beside, times(way, -Math.sqrt(deep))) : times(beside, radius / long(beside));
    out.push(add(middle, spot), add(middle, times(spot, 1 + high / radius)));
  }
  return out;
};
