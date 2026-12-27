/**
 * A box round a part of the block: three numbers for the place and one for the time where it begins, and the same where
 * it ends. Time is told in years after the start of 2000. Many boxes lie one after the other in one array.
 */
export const SIDES = 8;

export const empty = (): Float64Array =>
  Float64Array.of(Infinity, Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity, -Infinity);

/** Makes box `i` of a list wide enough to hold box `k` of another. */
export function hold(into: Float64Array, i: number, from: Float64Array, k: number): void {
  const [a, b] = [i * SIDES, k * SIDES];
  for (let d = 0; d < 4; d++) {
    if (from[b + d]! < into[a + d]!) into[a + d] = from[b + d]!;
    if (from[b + 4 + d]! > into[a + 4 + d]!) into[a + 4 + d] = from[b + 4 + d]!;
  }
}

/** How far a point is from box `i`, and nothing if it is inside. */
export function away(boxes: Float32Array | Float64Array, i: number, x: number, y: number, z: number): number {
  const o = i * SIDES;
  const dx = Math.max(boxes[o]! - x, 0, x - boxes[o + 4]!);
  const dy = Math.max(boxes[o + 1]! - y, 0, y - boxes[o + 5]!);
  const dz = Math.max(boxes[o + 2]! - z, 0, z - boxes[o + 6]!);
  return Math.hypot(dx, dy, dz);
}

/** How many years a date is from box `i`, and nothing if it is inside. */
export const awayInTime = (boxes: Float32Array | Float64Array, i: number, year: number): number =>
  Math.max(boxes[i * SIDES + 3]! - year, 0, year - boxes[i * SIDES + 7]!);
