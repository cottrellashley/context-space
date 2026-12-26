/**
 * A direction from the middle of the globe, as a unit vector. x points to where the equator meets the first meridian, y to
 * 90 degrees east on the equator and z to the north pole, which is how geologists hand each other the past of the Earth.
 */
export type Vec = readonly [x: number, y: number, z: number];

export const DEGREE = Math.PI / 180;

/** The direction of a place, from its longitude and latitude in radians. */
export const towards = (lon: number, lat: number): Vec => {
  const across = Math.cos(lat);
  return [across * Math.cos(lon), across * Math.sin(lon), Math.sin(lat)];
};

export const lonOf = (v: Vec): number => Math.atan2(v[1], v[0]);
/** By the two sides of the triangle and not by the sine alone, which is blunt near a pole. */
export const latOf = (v: Vec): number => Math.atan2(v[2], Math.hypot(v[0], v[1]));

export const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

export function unit(v: Vec): Vec {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
}

/** How far apart two directions are, as an angle. Exact for the smallest angles too. */
export const apart = (a: Vec, b: Vec): number => Math.atan2(Math.hypot(...cross(a, b)), dot(a, b));
