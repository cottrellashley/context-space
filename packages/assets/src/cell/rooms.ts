import { ease, mix, type Pen, TAU, type Trace } from '@hkp/engine';
import { about, nth } from '../_shared/coming.ts';
import { type Dot, disc, poly } from '../_shared/marks.ts';
import { oval } from '../_shared/oval.ts';
import { ruled } from '../_shared/ruled.ts';

export const NUCLEUS = { x: -0.1, y: 0.01, rx: 0.19, ry: 0.175 };
/** Folded skins beside the nucleus: how far out each of them lies, and from which angle to which. */
export const SKINS = [
  [1.28, -0.9, 0.9],
  [1.5, -0.7, 0.75],
  [1.72, -0.45, 0.6],
] as const;
export const BUBBLES: readonly Dot[] = [
  [0.12, 0.34],
  [0.45, 0.03],
  [-0.42, 0.1],
  [0.06, -0.37],
];
/** How many holes there are to be seen in the wall of the nucleus, through which everything goes in and out. */
const PORES = 15;

/** Where the points of a round end are, from one side of it to the other. */
const ROUNDING = Array.from({ length: 7 }, (_, i) => ((i + 1) / 8) * Math.PI);

/** A place at an angle round the nucleus, so many times as far out as its wall is, and a little more. */
export function round(angle: number, far: number, more = 0): Dot {
  const { x, y, rx, ry } = NUCLEUS;
  return [x + (rx * far + more) * Math.cos(angle), y + (ry * far + more) * Math.sin(angle)];
}

/** A flat sac that lies round the nucleus from one angle to another. It is so thick, and its ends are round. */
function sac(far: number, from: number, to: number, thick: number): Trace {
  const half = thick / 2;
  const cap = half / (far * NUCLEUS.rx);
  const [a, b] = [from + cap, to - cap];
  const along = Math.max(1, Math.ceil((b - a) / 0.06));
  const outline = [
    ...Array.from({ length: along + 1 }, (_, i) => round(mix(a, b, i / along), far, half)),
    ...ROUNDING.map((u) => round(b + cap * Math.sin(u), far, half * Math.cos(u))),
    ...Array.from({ length: along + 1 }, (_, i) => round(mix(b, a, i / along), far, -half)),
    ...ROUNDING.map((u) => round(a - cap * Math.sin(u), far, -half * Math.cos(u))),
  ];
  return (sheet) => poly(sheet, outline);
}

/** The room that keeps the DNA. It grows over the thread, which is wound up in it. */
export function nucleus(pen: Pen, much: number, open: number): void {
  const { x, y, rx, ry } = NUCLEUS;
  about(pen, x, y, much, () => {
    const wall = oval(x, y, rx, ry);
    pen.clear(wall);
    ruled(pen, wall, { angle: 0.7, gap: 0.042, weight: 0.55, strength: 0.7 });
    if (open === 0) pen.ink(wall, { weight: 0.9 });
    else {
      // close to, the wall is seen to be two skins that go over into each other wherever there is a hole
      const hole = 0.07 * open;
      for (let i = 0; i < PORES; i++) {
        const piece = sac(1, (i / PORES) * TAU + hole / 2, ((i + 1) / PORES) * TAU - hole / 2, 0.012 * open);
        pen.clear(piece);
        pen.ink(piece, { weight: mix(0.9, 0.7, open) });
      }
    }
    pen.fill(disc(x + 0.038, y - 0.0285, 0.061));
  });
}

/** The folded skins and the bubbles, which come after it. Close to, the skins are seen to be flat sacs. */
export function skins(pen: Pen, much: number, open: number): void {
  if (much === 0) return;
  const { x, y, rx, ry } = NUCLEUS;
  SKINS.forEach(([far, from, to], i) => {
    const long = ease(nth(much, i, SKINS.length));
    if (long === 0) return;
    const middle = (from + to) / 2;
    const [start, stop] = [mix(middle, from, long), mix(middle, to, long)];
    if (open === 0) {
      pen.ink((sheet) => sheet.ellipse(x, y, rx * far, ry * far, 0, start, stop), { weight: 0.6 });
      return;
    }
    const flat = sac(far, start, stop, 0.013 * open);
    pen.clear(flat);
    pen.ink(flat, { weight: 0.6 });
  });
  const bubbles =
    (radius: number): Trace =>
    (to) =>
      BUBBLES.forEach(([cx, cy], i) => {
        const size = ease(nth(much, i, BUBBLES.length));
        if (size > 0) disc(cx, cy, radius * size)(to);
      });
  if (open > 0) pen.clear(bubbles(0.022 * open));
  pen.ink(bubbles(0.022), { weight: 0.55 });
}
