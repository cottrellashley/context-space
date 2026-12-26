import { ease, mix, type Pen, type Sheet, TAU, type View } from '@hkp/engine';
import { slow } from '../_shared/coming.ts';
import type { Dot } from '../_shared/marks.ts';

const ARM = 0.5;
/** The corners of the small plate that the crystal began as. The arms grew out of them. */
const PLATE = 0.12;
/** The branches of an arm, in pairs: how far out a pair leaves the arm, and how long it is. */
const BRANCHES = [
  [0.17, 0.07],
  [0.27, 0.125],
  [0.36, 0.1],
  [0.43, 0.055],
] as const;
/** Shorter pairs between those, for a large drawing. */
const BETWEEN = [
  [0.145, 0.018],
  [0.22, 0.034],
  [0.245, 0.022],
  [0.315, 0.045],
  [0.34, 0.026],
  [0.395, 0.034],
  [0.465, 0.022],
] as const;
/** The branches branch as well: how far along, and how long, as parts of the length of the branch. */
const TWIGS = [
  [0.3, 0.32],
  [0.55, 0.34],
  [0.8, 0.2],
] as const;
/** Ice is built in sixes, so a branch leaves its arm at sixty degrees, and so does a branch of a branch. */
const SIXTH = TAU / 6;

/** It begins as a plate with six sides. The arms grow from its corners, and branch as they go. */
export function draw(pen: Pen, { px, seconds, presence }: View): void {
  const turn = seconds * 0.08 - 0.9 * (1 - slow(presence));
  for (let i = 0; i < 6; i++) {
    pen.at({ x: 0, y: 0, size: 1, turn: turn + i * SIXTH }, () => {
      arm(pen, presence);
      if (px > 240) detail(pen, presence, px);
    });
  }
}

/** One arm, pointing up, with its share of the plate. */
function arm(pen: Pen, presence: number): void {
  pen.ink((to) => {
    to.moveTo(0, 0);
    to.lineTo(0, -ARM * slow(presence));
  });
  pen.ink(
    (to) => {
      for (const [out, length] of BRANCHES) pair(to, out, length * growth(out, presence));
      plate(to, PLATE * slow(presence / 0.2));
    },
    { weight: 0.72 },
  );
}

/** Finer branches, and branches on the branches. Each is there when the drawing is large enough for it to be seen. */
function detail(pen: Pen, presence: number, px: number): void {
  const seen = (length: number): number => length * ease(length * px, 11, 15);
  pen.ink(
    (to) => {
      for (const [out, length] of BETWEEN) pair(to, out, seen(length) * growth(out, presence));
      for (const [out, length] of BRANCHES) {
        for (const [part, short] of TWIGS) {
          const grown = ease(growth(out, presence), part, 1);
          for (const side of [-1, 1]) {
            const from = along([0, -out], side * SIXTH, length * part);
            line(to, from, 0, seen(length * short) * grown);
            line(to, from, 2 * side * SIXTH, seen(length * short * 0.6) * grown);
          }
        }
      }
      // where the plate stood for a while before it went on growing
      plate(to, PLATE * mix(1, 0.66, ease(px, 260, 380)) * slow(presence / 0.2));
    },
    { weight: 0.5 },
  );
}

/** How far a branch has come that leaves the arm so far out. */
const growth = (out: number, presence: number): number => ease(presence, out * 1.5, out * 1.5 + 0.35);

/** The end of a straight line that is so long, at an angle to the arm. */
const along = ([x, y]: Dot, angle: number, length: number): Dot => [
  x + length * Math.sin(angle),
  y - length * Math.cos(angle),
];

function line(to: Sheet, from: Dot, angle: number, length: number): void {
  if (length === 0) return;
  to.moveTo(...from);
  to.lineTo(...along(from, angle, length));
}

/** Two branches, one to either side. */
function pair(to: Sheet, out: number, length: number): void {
  line(to, [0, -out], -SIXTH, length);
  line(to, [0, -out], SIXTH, length);
}

/** An arm's share of a plate: a corner of it, and half of either side. */
function plate(to: Sheet, corner: number): void {
  const middle = corner * Math.cos(SIXTH / 2);
  to.moveTo(...along([0, 0], -SIXTH / 2, middle));
  to.lineTo(0, -corner);
  to.lineTo(...along([0, 0], SIXTH / 2, middle));
}
