import { ease, mix, type Pen } from '@hkp/engine';
import { about, nth } from '../_shared/coming.ts';
import { type Dot, disc } from '../_shared/marks.ts';
import { oval } from '../_shared/oval.ts';
import { ruled } from '../_shared/ruled.ts';

export const NUCLEUS = { x: -0.1, y: 0.01, rx: 0.19, ry: 0.175 };
/** Folded skins beside the nucleus: how far out each of them lies, and from which angle to which. */
const SKINS = [
  [1.28, -0.9, 0.9],
  [1.5, -0.7, 0.75],
  [1.72, -0.45, 0.6],
] as const;
const BUBBLES: readonly Dot[] = [
  [0.12, 0.34],
  [0.45, 0.03],
  [-0.42, 0.1],
  [0.06, -0.37],
];

/** The room that keeps the DNA. It grows over the thread, which is wound up in it. */
export function nucleus(pen: Pen, much: number): void {
  const { x, y, rx, ry } = NUCLEUS;
  about(pen, x, y, much, () => {
    const wall = oval(x, y, rx, ry);
    pen.clear(wall);
    ruled(pen, wall, { angle: 0.7, gap: 0.042, weight: 0.55, strength: 0.7 });
    pen.ink(wall, { weight: 0.9 });
    pen.fill(disc(x + 0.038, y - 0.0285, 0.061));
  });
}

/** The folded skins and the bubbles, which come after it. */
export function skins(pen: Pen, much: number): void {
  if (much === 0) return;
  const { x, y, rx, ry } = NUCLEUS;
  SKINS.forEach(([far, from, to], i) => {
    const long = ease(nth(much, i, SKINS.length));
    if (long === 0) return;
    const middle = (from + to) / 2;
    pen.ink(
      (sheet) => sheet.ellipse(x, y, rx * far, ry * far, 0, mix(middle, from, long), mix(middle, to, long)),
      { weight: 0.6 },
    );
  });
  pen.ink(
    (to) => {
      BUBBLES.forEach(([cx, cy], i) => {
        const size = ease(nth(much, i, BUBBLES.length));
        if (size > 0) disc(cx, cy, 0.022 * size)(to);
      });
    },
    { weight: 0.55 },
  );
}
