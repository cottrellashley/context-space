import type { heightsOf, riversOf } from '@hkp/nature';
import { type Lines, plainer, strokes } from './shapes.ts';

/** The land as it looks from space, in squares of a quarter of a degree, from the north and from 180 degrees west. */
export interface Relief {
  readonly wide: number;
  readonly tall: number;
  /** For each square: how steeply it rises to the east and to the north, how rough it is, and how much of it is always white. */
  readonly data: Uint8Array;
}
type Heights = ReturnType<typeof heightsOf>;

/** The steepest slope that is told apart, and the roughest land, in metres. */
const [STEEP, ROUGH] = [0.06, 700];
/** The metres from one square to the next, at the equator. */
const QUARTER = 111_195;
const byte = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 255);

export function reliefOf({ cell, mean, rough, above }: Heights): Relief {
  const [wide, tall] = [360 / cell, 180 / cell];
  const data = new Uint8Array(wide * tall * 4);
  const snow = above[2];
  const [across, down] = [360 / snow.cell, 180 / snow.cell];
  /** From how high up the snow stays, evenly between the few places where that is known. */
  const white = (x: number, y: number): number => {
    const [u, v] = [((x + 0.5) * cell) / snow.cell - 0.5, ((y + 0.5) * cell) / snow.cell - 0.5];
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const of = (a: number, b: number): number =>
      snow.from[Math.min(down - 1, Math.max(0, b)) * across + ((a + across) % across)]!;
    const [p, q] = [u - i, v - j];
    return (
      (of(i, j) * (1 - p) + of(i + 1, j) * p) * (1 - q) + (of(i, j + 1) * (1 - p) + of(i + 1, j + 1) * p) * q
    );
  };
  for (let y = 0; y < tall; y++) {
    const lat = 90 - (y + 0.5) * cell;
    const step = 2 * cell * QUARTER;
    const flat = Math.max(0.15, Math.cos((lat * Math.PI) / 180));
    for (let x = 0; x < wide; x++) {
      const at = (a: number, b: number): number =>
        mean[Math.min(tall - 1, Math.max(0, b)) * wide + ((a + wide) % wide)]!;
      const k = y * wide + x;
      const east = (at(x + 1, y) - at(x - 1, y)) / (step * flat);
      const north = (at(x, y - 1) - at(x, y + 1)) / step;
      const top = mean[k]! + rough[k]! * 1.5 - white(x, y);
      data.set(
        [
          byte(0.5 + east / STEEP / 2),
          byte(0.5 + north / STEEP / 2),
          byte(rough[k]! / ROUGH),
          byte(0.5 + top / (rough[k]! * 2 + 300)),
        ],
        k * 4,
      );
    }
  }
  return { wide, tall, data };
}

/** The great rivers are drawn in groups: the longest first, which can be seen from the furthest away. */
export const LONG = [9e5, 3e5, 0] as const;
/** How far a line may be from where its river runs, in degrees, for each grade from the coarsest on. */
export const COURSES = [0.06, 0.008] as const;
const WIDE = 1e6;
/** The rivers as lines on the ball, for each grade in those groups. */
export function streamsOf({ lines }: ReturnType<typeof riversOf>): Lines[][] {
  const group = (off: number, least: number, i: number): Lines => {
    const ends: number[] = [];
    // the arms of a lake are not rivers
    for (const { line, wide, of, before } of lines)
      if (before?.wide !== 0 && of.long >= least && (i === 0 || of.long < LONG[i - 1]!))
        // each says how wide it is, for a wide one is seen by its own water. Behind a dam there is only the lake
        strokes(plainer([...line], off), [before ? WIDE : wide, 0, 0], ends, false);
    return { ends: new Float32Array(ends) };
  };
  return COURSES.map((off) => LONG.map((least, i) => group(off, least, i)));
}
