import { type Pen, TAU, type Trace, type View } from '@hkp/engine';
import { box } from '../_shared/boxes.ts';
import { nearer } from '../_shared/coming.ts';
import { solid } from '../_shared/marks.ts';
import { type Ripples, ripples } from '../_shared/water.ts';

const MAST = -0.02;
/** Where the reeds are tied together into a hull. */
const TIES = [-0.38, -0.2, 0.02, 0.22, 0.4];
const WATER: readonly Ripples[] = [
  [0.43, -0.7, 0.7, 0.05],
  [0.475, -0.5, 0.55, 0.035],
];

const sail: Trace = (to) => {
  to.moveTo(-0.3, -0.42);
  to.lineTo(0.28, -0.42);
  to.quadraticCurveTo(0.42, -0.12, 0.3, 0.1);
  to.quadraticCurveTo(0, 0.04, -0.28, 0.1);
  to.quadraticCurveTo(-0.18, -0.16, -0.3, -0.42);
  to.closePath();
};

const hull: Trace = (to) => {
  to.moveTo(-0.62, -0.02);
  to.quadraticCurveTo(-0.44, 0.24, 0, 0.25);
  to.quadraticCurveTo(0.46, 0.24, 0.64, -0.04);
  to.quadraticCurveTo(0.52, 0.4, 0.1, 0.41);
  to.lineTo(-0.12, 0.41);
  to.quadraticCurveTo(-0.52, 0.4, -0.62, -0.02);
  to.closePath();
};

export function draw(pen: Pen, { seconds, presence }: View): void {
  const swell = { x: 0, y: 0.016 * Math.sin(seconds * 1.3), size: 1, turn: 0.035 * Math.sin(seconds * 0.9) };
  nearer(
    pen,
    presence,
    () => {
      pen.at(swell, () => boat(pen));
      ripples(pen, WATER, seconds);
    },
    1.1,
  );
}

function boat(pen: Pen): void {
  pen.ink(
    (to) => {
      to.moveTo(MAST, 0.26);
      to.lineTo(MAST, -0.5);
    },
    { ink: 'mind' },
  );
  // the mast is held by a rope to each end of the boat
  pen.ink(
    (to) => {
      to.moveTo(-0.52, 0.1);
      to.lineTo(MAST, -0.48);
      to.lineTo(0.55, 0.1);
    },
    { weight: 0.5, ink: 'mind' },
  );

  solid(pen, sail, 'mind');
  pen.within(sail, () =>
    pen.hatch(box(0.04, -1, 1, 2), { angle: TAU / 4, gap: 0.034, weight: 0.45, strength: 0.7, ink: 'mind' }),
  );
  pen.ink(sail, { weight: 0.95, ink: 'mind' });

  solid(pen, hull);
  pen.hatch(hull, { angle: 0, gap: 0.035, weight: 0.7, strength: 0.95, ink: 'mind' });
  pen.within(hull, () =>
    pen.ink(
      (to) => {
        for (const x of TIES) {
          to.moveTo(x * 1.06, 0);
          to.lineTo(x * 0.94, 0.42);
        }
      },
      { weight: 0.8, ink: 'mind' },
    ),
  );
  pen.ink(hull, { weight: 1.1, ink: 'mind' });
}
