import { clamp, ease, mix, type Pen, type Sheet, type Trace } from '@hkp/engine';
import { type Dot, poly } from '../_shared/marks.ts';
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

/** A place in a branch: so far along it, and so far out from its middle, where the edge is half of its width out. */
function inside(
  { from, bend, to: end }: Branch,
  start: number,
  tip: number,
  along: number,
  out: number,
): Dot {
  const lie = Math.atan2(end[1] - from[1], end[0] - from[0]);
  const [a, b, c] = [(1 - along) ** 2, 2 * along * (1 - along), along * along];
  const far = out * mix(start, tip, along);
  return [
    a * from[0] + b * bend[0] + c * end[0] - Math.sin(lie) * far,
    a * from[1] + b * bend[1] + c * end[1] + Math.cos(lie) * far,
  ];
}

/** The foot of a trunk, where its roots go into the ground. `out` is how far they stand out, in widths of the trunk. */
function roots(to: Sheet, trunk: Branch, start: number, tip: number, out: number): void {
  const [x, y] = trunk.from;
  const at = (side: number, down: number): Dot => [x + side * start, y + down * start];
  const [left, right] = [inside(trunk, start, tip, 0.24, -0.5), inside(trunk, start, tip, 0.19, 0.5)];
  to.moveTo(...left);
  to.quadraticCurveTo(...at(-0.5 - 0.06 * out, -0.7), ...at(-0.5 - 1.15 * out, 0.36));
  to.quadraticCurveTo(...at(-0.5 - 0.5 * out, 0.34), ...at(-0.5 - 0.02 * out, 0.12));
  to.quadraticCurveTo(...at(-0.5 + 0.02 * out, 0.42), ...at(-0.12 - 0.12 * out, 0.6));
  to.quadraticCurveTo(...at(0.14, 0.5), ...at(0.24, 0.2));
  to.quadraticCurveTo(...at(0.5 + 0.2 * out, 0.36), ...at(0.5 + 0.8 * out, 0.3));
  to.quadraticCurveTo(...at(0.5 + 0.1 * out, -0.5), ...right);
  to.closePath();
}

/** Lines of bare paper down the side that is in the light: from where to where, and how far out from the middle. */
const LIGHT = [
  { from: 0.06, until: 0.5, out: 0.28 },
  { from: 0.56, until: 0.86, out: 0.26 },
  { from: 0.22, until: 0.42, out: 0.08 },
  { from: 0.62, until: 0.92, out: 0.04 },
];

function lit(pen: Pen, branches: readonly Branch[], start: number, tip: number, much: number): void {
  const lines: Trace = (to) => {
    for (const branch of branches) {
      // a branch goes up, so its left side is on the left of whoever climbs it
      for (const { from, until, out } of LIGHT) {
        const line = Array.from({ length: 9 }, (_, i) =>
          inside(branch, start, tip, mix(from, mix(from, until, much), i / 8), -out),
        );
        poly(to, line, false);
      }
    }
  };
  pen.ink(lines, { ink: pen.inks.paper, weight: 0.7 * ease(much, 0, 0.5) });
}

/** Where old branches fell from the first trees, in three rows up the stem: how far up each is, and to which side. */
const SCARS = Array.from({ length: 22 }, (_, i): Dot => [0.3 + 0.03 * i, (((2 * i) % 3) - 1) * 0.3]);

function scars(pen: Pen, trunk: Branch, start: number, tip: number, size: number): void {
  const { from, to: end } = trunk;
  const lie = Math.atan2(end[1] - from[1], end[0] - from[0]);
  pen.clear((to) => {
    for (const [up, side] of SCARS) {
      const width = mix(start, tip, up);
      const [x, y] = inside(trunk, start, tip, up, side);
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
    // a line of light needs a branch that is broad enough for it
    const light = long === 1 ? ease(start * px, 9, 15) * ease(modern, 0.6, 1) : 0;
    if (fork === 0 && light > 0) {
      pen.fill((to) => roots(to, shown[0]!, start, tip, 1.05 * light));
    }
    if (light > 0) lit(pen, shown, start, tip, light);
    const scarred = ease(px, 260, 420) * ease(presence, 0.7, 1) * (1 - ease(modern, 0, 0.4));
    if (fork === 0 && scarred > 0) scars(pen, shown[0]!, start, tip, scarred);
  });
}
