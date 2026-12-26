import type { Pen, Trace, View } from '@hkp/engine';
import { box } from '../_shared/boxes.ts';
import { swing } from '../_shared/coming.ts';
import { solid } from '../_shared/marks.ts';

/** From the left string to the right one. */
const STRINGS = [-1, -2 / 3, -1 / 3, 0, 1 / 3, 2 / 3, 1];
/** Where the strings are held: along the bar at the top, and along the ledge on the sound box. */
const [BAR, LEDGE] = [-0.385, 0.36];

const soundBox: Trace = (to) => {
  to.moveTo(-0.3, 0.16);
  to.quadraticCurveTo(0, 0.1, 0.3, 0.16);
  to.quadraticCurveTo(0.36, 0.44, 0.12, 0.48);
  to.lineTo(-0.12, 0.48);
  to.quadraticCurveTo(-0.36, 0.44, -0.3, 0.16);
  to.closePath();
};

/** One of the two arms: -1 is the left and 1 is the right. */
const arm =
  (side: number): Trace =>
  (to) => {
    to.moveTo(side * 0.29, 0.18);
    to.bezierCurveTo(side * 0.5, -0.06, side * 0.22, -0.2, side * 0.36, -0.48);
    to.lineTo(side * 0.41, -0.46);
    to.bezierCurveTo(side * 0.3, -0.18, side * 0.58, -0.02, side * 0.31, 0.24);
    to.closePath();
  };

export function draw(pen: Pen, { presence }: View): void {
  swing(pen, presence, () => lyre(pen), 0.9, 0, 0.48);
}

function lyre(pen: Pen): void {
  for (const side of [-1, 1]) {
    solid(pen, arm(side), 'mind', 0);
    if (side > 0) {
      pen.hatch(arm(side), { angle: 0.5, gap: 0.03, weight: 0.5, strength: 0.8, ink: 'mind' });
    }
    pen.ink(arm(side), { weight: 0.95, ink: 'mind' });
  }
  pen.ink(
    (to) => {
      to.moveTo(-0.42, BAR);
      to.lineTo(0.42, BAR);
    },
    { weight: 2.6, ink: 'mind' },
  );

  solid(pen, soundBox, 'mind');
  pen.within(soundBox, () =>
    pen.hatch(box(0.06, 0, 1, 1), { angle: 0.9, gap: 0.034, weight: 0.5, strength: 0.8, ink: 'mind' }),
  );
  pen.ink(soundBox, { weight: 1.1, ink: 'mind' });
  // the strings pass in front of the box
  pen.ink(
    (to) => {
      for (const i of STRINGS) {
        to.moveTo(i * 0.24, BAR);
        to.lineTo(i * 0.1, LEDGE);
      }
    },
    { weight: 0.5, ink: 'mind' },
  );
  pen.ink(
    (to) => {
      to.moveTo(-0.13, LEDGE);
      to.lineTo(0.13, LEDGE);
    },
    { weight: 1.2, ink: 'mind' },
  );
}
