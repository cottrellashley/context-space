import { ease, type Pen, type Trace, type View } from '@hkp/engine';
import { type Box, box } from '../_shared/boxes.ts';
import { built } from '../_shared/coming.ts';
import { pairs, poly, solid } from '../_shared/marks.ts';

/** What lies level: the beam on the columns with the frieze over it, and the three steps below them. */
const COURSES: readonly Box[] = [
  [-0.6, -0.18, 1.2, 0.1],
  [-0.6, 0.305, 1.2, 0.055],
  [-0.64, 0.36, 1.28, 0.055],
  [-0.68, 0.415, 1.36, 0.06],
];
/** Where the frieze ends and the beam begins. */
const BEAM = -0.128;

/** The columns stand between these heights, and here is the middle of each. */
const [HEAD, FOOT] = [-0.08, 0.305];
const COLUMNS = [-0.45, -0.27, -0.09, 0.09, 0.27, 0.45];
/** Half the width of a column where it stands, and at its neck, below the capital. */
const [WIDE, NECK] = [0.044, 0.037];
/** Where the flutes run, from -1 on the left of a column to 1 on the right. A few are enough from far away. */
const FEW = [-0.31, 0.31, 0.59];
const MORE = [-0.81, -0.59, 0, 0.77, 0.9];

const GABLE = pairs([-0.62, -0.18, 0, -0.45, 0.62, -0.18]);
/** The field within the gable, which is where the statues went. */
const FIELD = pairs([-0.45, -0.205, 0, -0.395, 0.45, -0.205]);

const gable: Trace = (to) => poly(to, GABLE);
const field: Trace = (to) => poly(to, FIELD);

/** A column with its capital: a cushion of stone that spreads out from the neck, and a flat slab on it. */
const column =
  (x: number): Trace =>
  (to) => {
    to.moveTo(x - WIDE, FOOT);
    to.lineTo(x - NECK, HEAD + 0.036);
    to.quadraticCurveTo(x - 0.05, HEAD + 0.03, x - 0.052, HEAD + 0.018);
    to.lineTo(x - 0.056, HEAD + 0.018);
    to.lineTo(x - 0.056, HEAD);
    to.lineTo(x + 0.056, HEAD);
    to.lineTo(x + 0.056, HEAD + 0.018);
    to.lineTo(x + 0.052, HEAD + 0.018);
    to.quadraticCurveTo(x + 0.05, HEAD + 0.03, x + NECK, HEAD + 0.036);
    to.lineTo(x + WIDE, FOOT);
    to.closePath();
  };

export function draw(pen: Pen, { px, presence }: View): void {
  built(pen, presence, () => temple(pen, ease(px, 200, 380)), -0.5, 0.52);
}

/** `near` is how far it has shown what can be seen of it only from near, from 0 to 1. */
function temple(pen: Pen, near: number): void {
  solid(pen, gable, 'mind');
  for (const stone of COURSES) solid(pen, box(...stone), 'mind', 0);
  dark(pen, near);
  for (const x of COLUMNS) {
    solid(pen, column(x), 'mind', 0);
    flutes(pen, x, near);
  }

  pen.hatch(field, { angle: 0.9, gap: 0.036, weight: 0.5, strength: 0.75, ink: 'mind' });
  pen.ink(field, { weight: 0.6, ink: 'mind' });
  frieze(pen, near);

  for (const stone of COURSES) pen.ink(box(...stone), { weight: 0.95, ink: 'mind' });
  for (const x of COLUMNS) pen.ink(column(x), { weight: 0.95, ink: 'mind' });
  pen.ink(gable, { weight: 0.95, ink: 'mind' });
}

/** It is dark behind the columns, and darker in the middle, where the two leaves of the door open as one comes near. */
function dark(pen: Pen, near: number): void {
  const [left, tall] = [COLUMNS[0]!, FOOT - HEAD];
  const door: Box = [-0.03 * near, 0.085, 0.06 * near, tall - 0.085];
  const tone = { angle: 0, weight: 0.55, strength: 0.95, ink: 'mind' };
  // the first line lies under the beam, and the last one on the step
  pen.at({ x: 0, y: HEAD, size: 1 }, () => {
    pen.hatch(box(left, 0, -2 * left, tall), { ...tone, gap: tall / 15 });
    if (near > 0) {
      pen.hatch(box(...door), { ...tone, gap: tall / 45 });
      pen.ink(box(...door), { weight: 0.55, ink: 'mind' });
    }
  });
}

function flutes(pen: Pen, x: number, near: number): void {
  pen.ink(
    (to) => {
      const flute = (across: number, long: number): void => {
        const [top, foot] = [HEAD + 0.042, FOOT - 0.005];
        to.moveTo(x + NECK * across, top);
        to.lineTo(x + (NECK + (WIDE - NECK) * long) * across, top + (foot - top) * long);
      };
      for (const across of FEW) flute(across, 1);
      if (near > 0) {
        for (const across of MORE) flute(across, near);
        // the neck, and the edge of the slab
        for (const [half, y] of [
          [NECK, HEAD + 0.036],
          [0.052, HEAD + 0.018],
        ] as const) {
          to.moveTo(x - half, y);
          to.lineTo(x - half + 2 * half * near, y);
        }
      }
    },
    { weight: 0.45, ink: 'mind' },
  );
}

/** Over every column and every gap is a block with grooves in it. From far away it is no more than a line. */
function frieze(pen: Pen, near: number): void {
  pen.ink(
    (to) => {
      to.moveTo(-0.6, BEAM);
      to.lineTo(0.6, BEAM);
      for (let i = -6; i <= 6; i++) {
        for (const groove of near > 0 ? [-1, -1 / 3, 1 / 3, 1] : [0]) {
          const x = i * 0.09 + groove * 0.017 * near;
          to.moveTo(x, -0.176);
          to.lineTo(x, BEAM);
        }
      }
    },
    { weight: 0.55, ink: 'mind' },
  );
}
