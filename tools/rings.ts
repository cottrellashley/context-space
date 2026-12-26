/** Outlines as the data files keep them. See "Larger data" in docs/assets.md. */
export type Point = readonly [number, number];

const area = (ring: readonly Point[]): number =>
  ring.reduce((sum, [x, y], i) => {
    const [u, v] = ring[(i + 1) % ring.length]!;
    return sum + x * v - u * y;
  }, 0);

/** An outer edge runs counterclockwise and a hole clockwise. */
export const turnedRight = (ring: readonly Point[], hole: boolean): readonly Point[] =>
  area(ring) > 0 === hole ? [...ring].reverse() : ring;

/** Whole numbers of `step` degrees: the first point, and then what to add to come to the next. The ring is closed. */
export function deltas(ring: readonly Point[], step: number): number[] {
  const flat: number[] = [];
  let x = 0;
  let y = 0;
  for (const [lon, lat] of ring) {
    const u = Math.round(lon / step);
    const v = Math.round(lat / step);
    if (flat.length && u === x && v === y) continue;
    flat.push(u - x, v - y);
    x = u;
    y = v;
  }
  return flat;
}

/** The other way about: the points, still as whole numbers. */
export function points(flat: readonly number[]): Point[] {
  const all: Point[] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i < flat.length; i += 2) {
    x += flat[i]!;
    y += flat[i + 1]!;
    all.push([x, y]);
  }
  return all;
}
