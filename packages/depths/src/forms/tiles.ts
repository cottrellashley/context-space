import type { Many, Vec } from '@hkp/solid';
import type { Seen } from '../level.ts';
import { type Copy, nearby } from '../levels/build.ts';

/** The eye is as far away as the page is tall, so many times over. */
export const EYE = 1.5;
/** How far from the middle something can be and still be on the page, when it lies so many pages below the face that is looked at. */
export const sight = ({ tall, wide }: Seen, deep = 0.5): number =>
  Math.hypot(tall, wide) * 0.5 * (1 + deep / EYE) + 1;

/** The places of a piece of ground that repeats, the nearest first, as far as it is seen. The first is the middle one. */
export function tiles(
  key: string,
  side: number,
  most: number,
  sides: Vec = [1, 1, 1],
): (seen: Seen) => { all: Many; others: Many } {
  const copies: Copy[] = [];
  const [ni, nj] = [Math.ceil(most / sides[0]), Math.ceil(most / sides[1])];
  for (let i = -ni; i <= ni; i++)
    for (let j = -nj; j <= nj; j++)
      copies.push({ at: [i * side * sides[0], j * side * sides[1], 0], size: 1 });
  const all = nearby(`${key}/tiles`, copies);
  const others = nearby(
    `${key}/others`,
    copies.filter(({ at }) => at[0] || at[1]),
  );
  return (seen) => {
    const reach = sight(seen) + side * 0.75;
    return { all: all(reach), others: others(reach) };
  };
}
