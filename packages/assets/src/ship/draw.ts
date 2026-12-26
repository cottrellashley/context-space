import { ease, type Pen, TAU, type Trace, type View } from '@hkp/engine';
import { box } from '../_shared/boxes.ts';
import { nearer } from '../_shared/coming.ts';
import { pairs, poly, solid } from '../_shared/marks.ts';
import { type Ripples, ripples } from '../_shared/water.ts';

/** The masts from the stern to the bow: where each stands, and how high it goes. */
const MASTS = [
  [-0.3, -0.36],
  [0.02, -0.5],
  [0.3, -0.34],
] as const;
/** The square sails, two to a mast: the middle of the yard it hangs from, how wide it is, and how far down it comes. */
const SAILS: readonly (readonly [x: number, y: number, width: number, drop: number])[] = [
  [-0.32, -0.3, 0.22, 0.19],
  [-0.34, -0.08, 0.28, 0.23],
  [0, -0.43, 0.24, 0.2],
  [-0.01, -0.2, 0.32, 0.33],
  [0.28, -0.28, 0.2, 0.17],
  [0.28, -0.08, 0.25, 0.22],
];
/** The sail with three corners that is set forward of the masts. */
const JIB = pairs([0.44, -0.14, 0.655, 0.02, 0.45, 0.13]);
const WATER: readonly Ripples[] = [
  [0.42, -0.72, 0.68, 0.05],
  [0.465, -0.52, 0.8, 0.035],
  [0.505, -0.66, 0.4, 0.06],
];

const hull: Trace = (to) => {
  to.moveTo(-0.6, 0.13);
  to.lineTo(-0.4, 0.15);
  to.quadraticCurveTo(0, 0.26, 0.5, 0.14);
  to.quadraticCurveTo(0.46, 0.34, 0.36, 0.4);
  to.lineTo(-0.46, 0.4);
  to.quadraticCurveTo(-0.56, 0.3, -0.6, 0.13);
  to.closePath();
};

/** A square sail with the wind behind it. */
const sail =
  (x: number, y: number, width: number, drop: number): Trace =>
  (to) => {
    const [left, right, foot] = [x - width / 2, x + width / 2, y + drop];
    to.moveTo(left, y);
    to.lineTo(right, y);
    to.quadraticCurveTo(right + 0.075, y + drop * 0.55, right + 0.01, foot);
    to.quadraticCurveTo(x + 0.05, y + drop * 0.86, left + 0.01, foot);
    to.quadraticCurveTo(left + 0.065, y + drop * 0.5, left, y);
    to.closePath();
  };

export function draw(pen: Pen, { seconds, presence }: View): void {
  // it sails in from the right with its sails furled, and lets them down as it comes
  const down = 0.12 + 0.88 * ease(presence, 0.2, 0.9);
  const swell = { x: 0, y: 0.016 * Math.sin(seconds * 1.3), size: 1, turn: 0.032 * Math.sin(seconds * 0.9) };
  nearer(
    pen,
    presence,
    () => {
      pen.at(swell, () => ship(pen, down));
      ripples(pen, WATER, seconds);
    },
    1.1,
  );
}

function ship(pen: Pen, down: number): void {
  pen.ink(
    (to) => {
      for (const [x, top] of MASTS) {
        to.moveTo(x, 0.24);
        to.lineTo(x, top);
      }
      to.moveTo(0.44, 0.15);
      to.lineTo(0.66, 0.02);
    },
    { ink: 'mind' },
  );

  for (const [x, y, width, drop] of SAILS) {
    const cloth = sail(x, y, width, drop * down);
    solid(pen, cloth, 'mind');
    pen.within(cloth, () =>
      pen.hatch(box(x + width * 0.1, y, width, drop), {
        angle: TAU / 4,
        gap: 0.034,
        weight: 0.45,
        strength: 0.7,
        ink: 'mind',
      }),
    );
    pen.ink(cloth, { weight: 0.85, ink: 'mind' });
  }
  const jib: Trace = (to) => poly(to, JIB);
  solid(pen, jib, 'mind');
  pen.ink(jib, { weight: 0.8, ink: 'mind' });

  solid(pen, hull);
  // these are the planks, and so they follow the deck
  pen.hatch(hull, { angle: -0.02, gap: 0.034, weight: 0.8, ink: 'mind' });
  pen.ink(hull, { weight: 1.1, ink: 'mind' });
}
