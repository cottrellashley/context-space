/** Places as points on a ball of radius 1, so that nothing is special about the poles or the date line. */
export const EARTH = 6.371e6;
const rad = Math.PI / 180;

export const x = (lon: number, lat: number): number => Math.cos(lat * rad) * Math.cos(lon * rad);
export const y = (lon: number, lat: number): number => Math.cos(lat * rad) * Math.sin(lon * rad);
export const z = (lat: number): number => Math.sin(lat * rad);

/** The straight line between two points of the ground, as a part of the ball's radius, for metres along it. */
export const chord = (metres: number, radius = EARTH): number =>
  2 * Math.sin(Math.min(Math.PI, metres / radius) / 2);

/** Where something is, part of the way along the shortest line from one place to another. */
export function between(
  [lonA, latA]: readonly [number, number],
  [lonB, latB]: readonly [number, number],
  u: number,
): [number, number] {
  const [ax, ay, az, bx, by, bz] = [
    x(lonA, latA),
    y(lonA, latA),
    z(latA),
    x(lonB, latB),
    y(lonB, latB),
    z(latB),
  ];
  const w = 2 * Math.asin(Math.min(1, Math.hypot(ax - bx, ay - by, az - bz) / 2));
  if (w < 1e-9) return [lonA, latA];
  const [k, l] = [Math.sin((1 - u) * w) / Math.sin(w), Math.sin(u * w) / Math.sin(w)];
  const [px, py, pz] = [ax * k + bx * l, ay * k + by * l, az * k + bz * l];
  return [Math.atan2(py, px) / rad, Math.atan2(pz, Math.hypot(px, py)) / rad];
}
