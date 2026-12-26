import { ease, type Pen, TAU, type View } from '@hkp/engine';
import { slow } from '../_shared/coming.ts';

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
/** Ice is built in sixes, so a branch leaves its arm at sixty degrees. */
const SIXTH = TAU / 6;

/** It begins as a plate with six sides. The arms grow from its corners, and branch as they go. */
export function draw(pen: Pen, { seconds, presence }: View): void {
  const turn = seconds * 0.08 - 0.9 * (1 - slow(presence));
  for (let i = 0; i < 6; i++) {
    pen.at({ x: 0, y: 0, size: 1, turn: turn + i * SIXTH }, () => arm(pen, presence));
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
      for (const [out, length] of BRANCHES) {
        const grown = length * ease(presence, out * 1.5, out * 1.5 + 0.35);
        if (grown === 0) continue;
        for (const side of [-1, 1]) {
          to.moveTo(0, -out);
          to.lineTo(side * grown * Math.sin(SIXTH), -out - grown * Math.cos(SIXTH));
        }
      }
      const corner = PLATE * slow(presence / 0.2);
      const middle = corner * Math.cos(SIXTH / 2);
      to.moveTo(-middle * Math.sin(SIXTH / 2), -middle * Math.cos(SIXTH / 2));
      to.lineTo(0, -corner);
      to.lineTo(middle * Math.sin(SIXTH / 2), -middle * Math.cos(SIXTH / 2));
    },
    { weight: 0.72 },
  );
}
