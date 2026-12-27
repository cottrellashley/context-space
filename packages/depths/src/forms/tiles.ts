import type { Many } from '@hkp/solid';
import type { Seen } from '../level.ts';
import { many } from '../levels/build.ts';

/** How far from the middle something can be and still be on the page, some way below the face that is looked at. */
export const sight = ({ tall, wide }: Seen, deep = 0.5): number =>
  Math.hypot(tall, wide) * 0.5 * (1 + deep / 1.5) + 1;

/** The places of a piece of ground that repeats, the nearest first, as far as it is seen. The first is the middle one. */
export function tiles(key: string, side: number, most: number): (seen: Seen) => { all: Many; others: Many } {
  const at: [number, number, number][] = [];
  for (let i = -most; i <= most; i++) for (let j = -most; j <= most; j++) at.push([i * side, j * side, 0]);
  at.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  const far = at.map((p) => Math.hypot(p[0], p[1]));
  const copies = at.map((p) => ({ at: p, size: 1 }));
  const all = many(`${key}/tiles`, copies);
  const others = many(`${key}/others`, copies.slice(1));
  return (seen) => {
    const reach = sight(seen) + side * 0.75;
    const beyond = far.findIndex((r) => r > reach);
    const count = beyond < 0 ? far.length : beyond;
    return { all: { ...all, count }, others: { ...others, count: count - 1 } };
  };
}
