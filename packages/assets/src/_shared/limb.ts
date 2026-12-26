import type { Trace } from '@hkp/engine';
import type { Dot } from './marks.ts';

/** A limb: it is as thick as the one radius where it starts and as the other where it ends, and round at both. */
export const limb =
  ([ax, ay]: Dot, [bx, by]: Dot, start: number, end: number): Trace =>
  (to) => {
    const lie = Math.atan2(by - ay, bx - ax);
    const [left, right] = [lie - Math.PI / 2, lie + Math.PI / 2];
    to.moveTo(ax + start * Math.cos(left), ay + start * Math.sin(left));
    to.arc(bx, by, end, left, right);
    to.arc(ax, ay, start, right, left + 2 * Math.PI);
    to.closePath();
  };
