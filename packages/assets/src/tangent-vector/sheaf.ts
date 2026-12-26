/** Other curves that go through the point as the first one does: the same way, and just as fast. */
import { mix } from '@hkp/engine';
import type { Dot } from '../_shared/marks.ts';
import { placeAt, velocityAt } from './curve.ts';

/** How far behind the point and ahead of it they are drawn, along the arrow. */
export const FAR = 0.34;
/** How far to the side of the arrow each of them comes from, that far behind, and how far to the side it goes. */
const SIDES = [
  [-0.2, -0.11],
  [-0.07, -0.19],
  [0, 0],
  [0.08, 0.06],
  [-0.02, 0.14],
  [0.16, 0.21],
] as const;
export const MANY = SIDES.length;

/**
 * Where one of them is some beats before or after it goes through the point. While `apart` is 0 it is the first curve
 * itself, and as that grows to 1 it takes a way of its own. It goes through the point with the same velocity all the
 * while, because how far it strays to the side grows with the square of the time.
 */
export function strayAt(which: number, beat: number, time: number, apart: number): Dot {
  const [x, y] = placeAt(beat);
  const [u, v] = velocityAt(beat);
  const pace = Math.hypot(u, v);
  const [behind, ahead] = SIDES[which]!;
  const far = (time * pace) / FAR;
  const side = (far * far * (ahead + behind + (ahead - behind) * far)) / 2;
  const [p, q] = placeAt(beat + time);
  return [mix(p, x + u * time - (v / pace) * side, apart), mix(q, y + v * time + (u / pace) * side, apart)];
}
