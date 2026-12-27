/** What is said of every place that is grown and not recorded. */
export const EXAMPLE = 'What stands here is an example.';
/** Somewhere on the ground, by where that piece of land is today, and which plate carries it. */
export interface Spot {
  readonly lon: number;
  readonly lat: number;
  /** Its place in the list of plates, or -1 for the floor of a sea that is no longer there. */
  readonly plate: number;
}
/** How a place was at a date. What stands there is what is likely, and not what is recorded. */
export interface Scene {
  readonly id: string;
  readonly name: string;
  readonly say: string;
  /** Whether people worked the land. It is a little more yellow then. */
  readonly worked: boolean;
  /** Whether there are trees, so that the leaf can hang from one. */
  readonly trees: boolean;
  /** Which kind of tree that is, by its name in the tables. */
  readonly tree?: string;
  /** How much snow lies in the middle of winter, from 0 to 1. */
  readonly snow: number;
  /** What a drop of the water there is: fresh, of the sea, of a salt lake or brine, by the names of the steps. */
  readonly water: string;
  /** The leaf that the way down leads into, where anything has leaves. */
  readonly leaf?: Leaf;
}
export interface Leaf {
  readonly name: string;
  readonly say: string;
  /** In metres. */
  readonly long: number;
  readonly lobes: number;
}
/** Where the way down leads if nothing else is looked at: the edge of Philadelphia, where Franklin flew his kite. */
export const PHILADELPHIA = { lon: -75.156, lat: 39.951 } as const;
/** The size of a field, in metres. */
export const FIELD = [170, 120] as const;
/** Where one of its corners is, so that no fence crosses the spot. */
export const CORNER = [-66, -84] as const;

// ---- chance that is always the same for the same place
export function chance(x: number, y: number, k: number): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(k | 0, 2147483647 - 58)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  h = Math.imul(h, 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}
/** From -1 to 1, and smooth. */
export function wave(x: number, y: number, k: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [u, v] = [x - i, y - j];
  const [s, t] = [u * u * u * (u * (u * 6 - 15) + 10), v * v * v * (v * (v * 6 - 15) + 10)];
  const a = chance(i, j, k) * (1 - s) + chance(i + 1, j, k) * s;
  const b = chance(i, j + 1, k) * (1 - s) + chance(i + 1, j + 1, k) * s;
  return (a * (1 - t) + b * t) * 2 - 1;
}
