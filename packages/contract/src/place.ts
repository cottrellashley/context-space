import type { MomentText } from './moment.ts';

/** Three numbers in metres, along the axes of a frame. */
export type Vec3 = readonly [number, number, number];

/** A turn, as x, y, z, w. */
export type Quat = readonly [number, number, number, number];

/**
 * A point in a frame. In space it is x, y, z in metres. On a globe it is longitude and latitude in degrees and the
 * height above the ground in metres, which may be left out: 0 stands on the ground, wherever the ground is.
 */
export type Point = Vec3 | readonly [number, number];

/** A path with dates. Between two dates it goes the shortest way, over the ground on a globe, and is known to be ours. */
export type Path = readonly (readonly [when: MomentText, at: Point])[];

/**
 * Where a thing is.
 *
 * - a point, or a ball round it, whose radius is the thing's own;
 * - a path that it takes;
 * - a shape, such as the land of a state, kept in a file with the ball it fits in;
 * - everywhere in its frame.
 */
export type Place =
  | { readonly at: Point; readonly radius?: number | string }
  | { readonly along: Path; readonly radius?: number | string }
  | { readonly shape: string; readonly at: Point; readonly radius: number | string }
  | { readonly all: true };

const RAD = Math.PI / 180;

/** The direction that is straight up at a longitude and latitude, in the axes of the globe. */
export const upAt = (lon: number, lat: number): Vec3 => {
  const c = Math.cos(lat * RAD);
  return [c * Math.cos(lon * RAD), c * Math.sin(lon * RAD), Math.sin(lat * RAD)];
};

/** Longitude and latitude of a direction that is straight up. */
export const lonLatOf = (up: Vec3): readonly [number, number] => [
  Math.atan2(up[1], up[0]) / RAD,
  Math.atan2(up[2], Math.hypot(up[0], up[1])) / RAD,
];

/**
 * The point of a globe above which `up` is straight up, in metres from its middle. `radii` are the globe's radius at
 * the equator and at the poles. This is the usual geodetic latitude, so it agrees with maps and with satellites.
 */
export const onGlobe = (up: Vec3, radii: readonly [number, number], height = 0): Vec3 => {
  const a = radii[0] * radii[0];
  const b = radii[1] * radii[1];
  const k = 1 / Math.sqrt(a * (up[0] * up[0] + up[1] * up[1]) + b * up[2] * up[2]);
  return [up[0] * (a * k + height), up[1] * (a * k + height), up[2] * (b * k + height)];
};

/** Longitude, latitude and height of a point given in metres from the middle of a globe. */
export const fromGlobe = (p: Vec3, radii: readonly [number, number]): Vec3 => {
  const flat = Math.hypot(p[0], p[1]);
  const [a, b] = radii;
  const e = 1 - (b * b) / (a * a);
  // from a first guess, a few steps of the usual rule give the last digit
  let lat = Math.atan2(p[2], flat * (1 - e));
  for (let i = 0; i < 6; i++) {
    const s = Math.sin(lat);
    const n = a / Math.sqrt(1 - e * s * s);
    lat = Math.atan2(p[2] + e * n * s, flat);
  }
  const lon = Math.atan2(p[1], p[0]);
  const up = upAt(lon / RAD, lat / RAD);
  const g = onGlobe(up, radii);
  const height = (p[0] - g[0]) * up[0] + (p[1] - g[1]) * up[1] + (p[2] - g[2]) * up[2];
  return [lon / RAD, lat / RAD, height];
};

/** East, north and up at a place on a globe, in the axes of the globe. */
export const axesAt = (lon: number, lat: number): readonly [Vec3, Vec3, Vec3] => {
  const [so, co, sa, ca] = [
    Math.sin(lon * RAD),
    Math.cos(lon * RAD),
    Math.sin(lat * RAD),
    Math.cos(lat * RAD),
  ];
  return [
    [-so, co, 0],
    [-sa * co, -sa * so, ca],
    [ca * co, ca * so, sa],
  ];
};
