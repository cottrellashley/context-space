import { clamp, ease, mix, type Pen, type Sheet } from '@hkp/engine';
import type { Dot } from '../_shared/marks.ts';
import { oval } from '../_shared/oval.ts';
import type { Branch, Grown } from './grown.ts';

/** How thick the trunk is, and how much of that is left after each fork. */
const TRUNK = 0.022;
const THINNER = 0.63;
const thick = (fork: number): number => TRUNK * THINNER ** fork;

/** The branch as it is seen close to: a shape with two sides, round where it starts and thinner where it ends. */
function limb(to: Sheet, { from, bend, to: end }: Branch, start: number, tip: number): void {
  const lie = Math.atan2(end[1] - from[1], end[0] - from[0]);
  const beside = ([x, y]: Dot, width: number): Dot => [x - Math.sin(lie) * width, y + Math.cos(lie) * width];
  const middle = (start + tip) / 2;
  to.moveTo(...beside(from, start / 2));
  to.quadraticCurveTo(...beside(bend, middle / 2), ...beside(end, tip / 2));
  to.lineTo(...beside(end, -tip / 2));
  to.quadraticCurveTo(...beside(bend, -middle / 2), ...beside(from, -start / 2));
  to.arc(...from, start / 2, lie - Math.PI / 2, lie + Math.PI / 2, true);
  to.closePath();
}

/** Where old branches fell from the first trees, in three rows up the stem: how far up each is, and to which side. */
const SCARS = Array.from({ length: 22 }, (_, i): Dot => [0.3 + 0.03 * i, (((2 * i) % 3) - 1) * 0.3]);

function scars(pen: Pen, { from, bend, to: end }: Branch, start: number, tip: number, size: number): void {
  const lie = Math.atan2(end[1] - from[1], end[0] - from[0]);
  pen.clear((to) => {
    for (const [up, side] of SCARS) {
      const [a, b, c] = [(1 - up) ** 2, 2 * up * (1 - up), up * up];
      const width = mix(start, tip, up);
      const x = a * from[0] + b * bend[0] + c * end[0] - Math.sin(lie) * side * width;
      const y = a * from[1] + b * bend[1] + c * end[1] + Math.cos(lie) * side * width;
      oval(x, y, 0.19 * width * size, 0.11 * width * size, lie)(to);
    }
  });
}

interface How {
  readonly px: number;
  readonly presence: number;
  readonly modern: number;
  /** Where the wind has taken a point. */
  readonly blown: (at: Dot) => Dot;
}

/** The trunk and the branches, fork by fork from the foot. */
export function wood(pen: Pen, { branches: forks }: Grown, { px, presence, modern, blown }: How): void {
  const stout = mix(0.5, 1, ease(presence, 0, 0.8));
  forks.forEach((branches, fork) => {
    const long = presence === 1 ? 1 : clamp(presence * 9.5 - fork);
    if (long === 0) return;
    const shown = branches.map(({ from, bend, to }): Branch => {
      const [a, b, c] = [blown(from), blown(bend), blown(to)];
      const along = (d: Dot): Dot => [mix(a[0], d[0], long), mix(a[1], d[1], long)];
      return { from: a, bend: along(b), to: along(c) };
    });
    // the first trees had a swollen foot
    const [start, tip] = [
      thick(fork) * (fork === 0 ? mix(2, 1, modern) : 1) * stout,
      thick(fork + 1) * stout,
    ];
    pen.fill((to) => {
      for (const branch of shown) limb(to, branch, start, tip);
    });
    pen.ink(
      (to) => {
        for (const { from, bend, to: end } of shown) {
          to.moveTo(...from);
          to.quadraticCurveTo(...bend, ...end);
        }
      },
      { weight: Math.max(0.42, 3 * THINNER ** fork) * stout },
    );
    const scarred = ease(px, 260, 420) * ease(presence, 0.7, 1) * (1 - ease(modern, 0, 0.4));
    if (fork === 0 && scarred > 0) scars(pen, shown[0]!, start, tip, scarred);
  });
}
