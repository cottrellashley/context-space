/** Outlines are rings of longitudes and latitudes, one number after the other. A ring in a ring is a hole. */
export type Outline = readonly (readonly number[])[];

/**
 * How far a point is from an outline, in metres over the ground, and 0 inside it. It lays the ground flat round the
 * point, so it is right for what is near and too large for what is on the other side of the world.
 */
export function outside(outline: Outline, lon: number, lat: number): number {
  const [up, across] = [111_195, 111_195 * Math.cos((lat * Math.PI) / 180)];
  let [inside, nearest] = [false, Number.POSITIVE_INFINITY];
  for (const ring of outline) {
    let [ax, ay] = [round(ring[ring.length - 2]! - lon) * across, (ring[ring.length - 1]! - lat) * up];
    for (let i = 0; i < ring.length; i += 2) {
      const [bx, by] = [round(ring[i]! - lon) * across, (ring[i + 1]! - lat) * up];
      const [dx, dy] = [bx - ax, by - ay];
      if (ay > 0 !== by > 0 && ax - (ay * dx) / dy > 0) inside = !inside;
      const long = dx * dx + dy * dy;
      const t = long ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / long)) : 0;
      nearest = Math.min(nearest, Math.hypot(ax + dx * t, ay + dy * t));
      [ax, ay] = [bx, by];
    }
  }
  return inside ? 0 : nearest;
}
/** The short way round. */
const round = (degrees: number): number =>
  degrees > 180 ? degrees - 360 : degrees < -180 ? degrees + 360 : degrees;
