/** Longitude and latitude, in degrees. */
export type LonLat = readonly [lon: number, lat: number];
export type Vec = readonly [number, number, number];

/** The Earth, in metres. */
export const EARTH = 6.371e6;

/**
 * The ground is a cube that was blown up into a ball. Each of its six sides is a square, and is cut into four squares, and
 * each of those again, as often as one likes. So every square has a name of whole numbers, and all of one level are about
 * as large, at the poles as well as anywhere. After 30 cuts they are about a centimetre wide.
 */
export interface Cell {
  readonly side: number;
  /** How often its side of the cube was cut. */
  readonly level: number;
  readonly i: number;
  readonly j: number;
}
/** How wide a square of level 0 is on average, in metres on a ball of radius 1. */
export const SIDE = Math.sqrt((4 * Math.PI) / 6);
export const wideOf = (level: number, radius = EARTH): number => (SIDE * radius) / 2 ** level;

/** Which way each side of the cube looks, and the ways along it. */
const SIDES: readonly (readonly [Vec, Vec, Vec])[] = [
  [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ],
  [
    [0, 1, 0],
    [-1, 0, 0],
    [0, 0, 1],
  ],
  [
    [0, 0, 1],
    [-1, 0, 0],
    [0, -1, 0],
  ],
  [
    [-1, 0, 0],
    [0, 0, -1],
    [0, -1, 0],
  ],
  [
    [0, -1, 0],
    [0, 0, -1],
    [1, 0, 0],
  ],
  [
    [0, 0, -1],
    [0, 1, 0],
    [1, 0, 0],
  ],
];
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Squares in the middle of a side would be larger than those at its corners. This evens them out. */
const bend = (s: number): number => (s >= 0.5 ? (4 * s * s - 1) / 3 : (1 - 4 * (1 - s) * (1 - s)) / 3);
const unbend = (u: number): number => (u >= 0 ? 0.5 * Math.sqrt(1 + 3 * u) : 1 - 0.5 * Math.sqrt(1 - 3 * u));

/** A point on a ball of radius 1. `s` and `t` go from 0 to 1 along a side of the cube. */
export function pointOf(side: number, s: number, t: number): [number, number, number] {
  const [n, a, b] = SIDES[side]!;
  const [u, v] = [bend(s), bend(t)];
  const x = n[0] + u * a[0] + v * b[0];
  const y = n[1] + u * a[1] + v * b[1];
  const z = n[2] + u * a[2] + v * b[2];
  const long = Math.sqrt(x * x + y * y + z * z);
  return [x / long, y / long, z / long];
}
/** How large the ground is that a small square covers there, as a share of what it is on average. */
export function areaAt(s: number, t: number): number {
  const [u, v] = [bend(s), bend(t)];
  const long = Math.sqrt(1 + u * u + v * v);
  return ((Math.max(s, 1 - s) * Math.max(t, 1 - t) * 64) / 9 / (SIDE * SIDE)) * (1 / (long * long * long));
}
/** The side of the cube that a point is on, and how far along it. */
export function sideOf(p: Vec): readonly [side: number, s: number, t: number] {
  const [x, y, z] = [Math.abs(p[0]), Math.abs(p[1]), Math.abs(p[2])];
  const axis = x >= y && x >= z ? 0 : y >= z ? 1 : 2;
  const side = p[axis]! >= 0 ? axis : axis + 3;
  const [n, a, b] = SIDES[side]!;
  const far = dot(n, p);
  return [side, unbend(dot(a, p) / far), unbend(dot(b, p) / far)];
}
export function fromLonLat([lon, lat]: LonLat): [number, number, number] {
  const [l, p] = [(lon * Math.PI) / 180, (lat * Math.PI) / 180];
  return [Math.cos(p) * Math.cos(l), Math.cos(p) * Math.sin(l), Math.sin(p)];
}
export const toLonLat = (p: Vec): LonLat => [
  (Math.atan2(p[1], p[0]) * 180) / Math.PI,
  (Math.atan2(p[2], Math.hypot(p[0], p[1])) * 180) / Math.PI,
];
/** The square of one level that a point is in. */
export function cellAt(p: Vec, level: number): Cell {
  const [side, s, t] = sideOf(p);
  const n = 2 ** level;
  const at = (x: number): number => Math.min(n - 1, Math.max(0, Math.floor(x * n)));
  return { side, level, i: at(s), j: at(t) };
}
export const middleOf = ({ side, level, i, j }: Cell): [number, number, number] =>
  pointOf(side, (i + 0.5) / 2 ** level, (j + 0.5) / 2 ** level);
export const nameOf = ({ side, level, i, j }: Cell): string => `${side}/${level}/${i}/${j}`;

/** East, north and up at one point of a ball, to tell where others are from there. */
export interface Frame {
  readonly at: Vec;
  readonly east: Vec;
  readonly north: Vec;
}
export function frameAt(at: Vec): Frame {
  const flat = Math.hypot(at[0], at[1]) || 1e-300;
  const [c, s] = [at[0] / flat, at[1] / flat];
  return { at, east: [-s, c, 0], north: [-at[2] * c, -at[2] * s, flat] };
}
/** Where a point is from the middle of a frame, in metres east, north and up. It is exact however large the frame is. */
export function inFrame({ at, east, north }: Frame, p: Vec, radius: number): [number, number, number] {
  const d: Vec = [(p[0] - at[0]) * radius, (p[1] - at[1]) * radius, (p[2] - at[2]) * radius];
  return [dot(d, east), dot(d, north), dot(d, at)];
}
/** The point of the ball that is so many metres east and north of the middle of a frame, as `inFrame` tells it. */
export function outOf({ at, east, north }: Frame, x: number, y: number, radius: number): Vec {
  const a = x / radius;
  const b = y / radius;
  const up = Math.sqrt(Math.max(0, 1 - a * a - b * b));
  return [
    at[0] * up + east[0] * a + north[0] * b,
    at[1] * up + east[1] * a + north[1] * b,
    at[2] * up + east[2] * a + north[2] * b,
  ];
}
