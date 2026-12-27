import { bead, type Piece, type Tint, type Vec } from '@hkp/solid';
import { capsule } from '../levels/build.ts';
import { anywhere, grows, roll } from '../levels/chance.ts';
import type { Form } from './form.ts';

/** Small things that drift and tumble in water. None of them is ever on the way that the reader takes. */
export interface Swimmers {
  readonly many: number;
  /** Half their width, and how much longer than wide they are. */
  readonly size: number;
  readonly long: number;
  readonly wash: Tint;
  /** How far from the point they are at most. */
  readonly far: number;
}
/** How far they are drawn, against the height of the page. */
const SEEN = 2.2;

export const swimmers =
  (kinds: readonly Swimmers[]): Form =>
  ({ id, seed }) => {
    const lots = kinds.map((k, n) => ({
      ...k,
      shape: k.long > 1.1 ? capsule(`${id}/${n}`, 1, k.long, 14, 14) : bead,
      data: new Float32Array(k.many * 8),
      each: Array.from({ length: k.many }, (_, i) => {
        const [x, y, z] = anywhere(roll(i, n, seed + 1), roll(i, n, seed + 2));
        const r = k.far * (0.12 + 0.88 * roll(i, n, seed + 3) ** 0.5);
        const size = k.size * (0.7 + 0.6 * roll(i, n, seed + 4));
        // they stay clear of the line from the reader to the point
        const side = Math.max(1, (size * (k.long + 1.4)) / (Math.hypot(x, y) * r));
        return { at: [x * r * side, y * r * side, Math.min(z, 0.25) * r] as Vec, size };
      }),
    }));
    let version = 0;
    return ({ tall, sec }) => {
      version++;
      return lots.flatMap(({ shape, data, each, wash, long, size, far }, n): Piece[] => {
        let count = 0;
        // they are too small to be seen until they are all round
        const there = grows(far * 2.4, far * 1.2, tall);
        if (!there) return [];
        each.forEach((c, i) => {
          if (Math.hypot(...c.at) > SEEN * tall) return;
          const w = (k: number, pace: number): number =>
            Math.sin(sec * pace * (0.6 + 0.8 * roll(i, k, seed + 7)) + 6.3 * roll(i, k, seed + 8));
          const d = c.size * 1.2;
          const a = 0.35 * sec * (roll(i, 5, seed) - 0.5) + 6.3 * roll(i, 6, seed);
          const [x, y, z] = anywhere(roll(i, 7, seed + n), roll(i, 8, seed + n));
          const s = Math.sin(a / 2);
          data.set(
            [
              ...[c.at[0] + d * w(1, 0.4), c.at[1] + d * w(2, 0.4), c.at[2] + d * w(3, 0.3), c.size * there],
              ...[x * s, y * s, z * s, Math.cos(a / 2)],
            ],
            count * 8,
          );
          count++;
        });
        if (!count) return [];
        const how = long > 1.1 ? ({ skin: 'bands', how: [0.35, 0, 0, 0] } as const) : {};
        return [
          {
            shape,
            wash,
            many: { key: `${id}/${n}`, version, data, count },
            fine: size,
            outline: 0.9,
            ...how,
          },
        ];
      });
    };
  };
