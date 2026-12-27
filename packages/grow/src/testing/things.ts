import { frameAt, fromLonLat, inFrame, type LonLat, outOf, toLonLat } from '../cells.ts';
import type { Tile } from '../tile.ts';

/** How large the Earth is that things are grown on in the tests, in metres. */
export const RADIUS = 6.371e6;

/** One thing on a piece of ground, as a test likes to ask about it. */
export interface One {
  readonly kind: string;
  readonly seed: number;
  readonly at: LonLat;
  readonly rank: number;
  readonly wide: number;
  readonly from: number;
  readonly to: number;
}
export function thingsOn(tile: Tile): One[] {
  const frame = frameAt(fromLonLat(tile.at));
  const { at, seed, rank, wide, from, to, runs } = tile.things;
  return runs.flatMap(({ kind, first, count }) =>
    Array.from({ length: count }, (_, n) => {
      const i = first + n;
      const spot = toLonLat(outOf(frame, at[i * 3]!, at[i * 3 + 1]!, RADIUS));
      return { kind, seed: seed[i]!, at: spot, rank: rank[i]!, wide: wide[i]!, from: from[i]!, to: to[i]! };
    }),
  );
}
export const apart = (a: LonLat, b: LonLat): number => {
  const [x, y] = inFrame(frameAt(fromLonLat(a)), fromLonLat(b), RADIUS);
  return Math.hypot(x, y);
};
export const named = (list: readonly One[]): Map<string, One> =>
  new Map(list.map((t) => [`${t.kind} ${t.seed}`, t]));
