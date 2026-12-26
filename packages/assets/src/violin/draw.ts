import type { Pen, Trace, View } from '@hkp/engine';
import { swing } from '../_shared/coming.ts';
import { type Dot, flow, mirror, pairs, poly, solid } from '../_shared/marks.ts';

/** The right side of the body, from the neck to the foot. The left side is the same, turned over. */
const SIDE = pairs([
  0.06, -0.077, 0.137, -0.058, 0.177, 0, 0.174, 0.072, 0.137, 0.125, 0.162, 0.16, 0.116, 0.191, 0.103, 0.244,
  0.119, 0.29, 0.176, 0.316, 0.206, 0.369, 0.218, 0.435, 0.186, 0.51, 0.104, 0.557,
]);
const BODY: Dot[] = [[0, -0.06], ...SIDE, [0, 0.566], ...mirror(SIDE).slice(SIDE.length)];
/** The part of the belly that is turned from the light. */
const DARK = pairs([0.023, 0.58, 0.348, 0.58, 0.348, -0.116, 0.116, -0.07, 0.058, 0.244, 0.128, 0.383]);

const FINGERBOARD = pairs([-0.02, -0.429, 0.02, -0.429, 0.03, 0.133, -0.03, 0.133]);
const TAILPIECE = pairs([-0.0255, 0.348, 0.0255, 0.348, 0.042, 0.493, -0.042, 0.493]);
const BRIDGE = 0.269;
/** The four strings, from the middle outwards on either side. */
const STRINGS = [-1.5, -0.5, 0.5, 1.5];
/** The pegs that tighten them: how high each is, and which side it is on. */
const PEGS = [
  [-0.455, -1],
  [-0.466, 1],
  [-0.485, -1],
  [-0.496, 1],
] as const;

const body: Trace = (to) => flow(to, BODY, true);

export function draw(pen: Pen, { seconds, presence }: View): void {
  // it hangs by its scroll, a little to one side, and sways
  const turn = 0.52 + 0.022 * Math.sin(seconds * 1.1);
  swing(pen, presence, () => pen.at({ x: 0, y: 0, size: 1, turn }, () => violin(pen)), -1.1, 0.24, -0.42);
}

function violin(pen: Pen): void {
  solid(pen, body, 'mind');
  pen.within(body, () =>
    pen.hatch((to) => poly(to, DARK), { angle: 0.55, gap: 0.034, weight: 0.5, strength: 0.7, ink: 'mind' }),
  );
  pen.ink(body, { weight: 1.1, ink: 'mind' });
  pen.fill((to) => poly(to, FINGERBOARD), 'mind');
  pen.fill((to) => poly(to, TAILPIECE), 'mind');

  pen.ink(
    (to) => {
      for (const side of [-1, 1]) {
        to.moveTo(side * 0.02, -0.429);
        to.lineTo(side * 0.016, -0.51);
      }
      scroll(to);
      for (const [y, side] of PEGS) {
        to.moveTo(0, y);
        to.lineTo(side * 0.064, y - 0.007);
      }
    },
    { weight: 0.9, ink: 'mind' },
  );

  pen.ink(
    (to) => {
      for (const i of STRINGS) {
        to.moveTo(i * 0.014, 0.133);
        to.lineTo(i * 0.021, BRIDGE);
        to.lineTo(i * 0.014, 0.348);
      }
    },
    { weight: 0.42, ink: 'mind' },
  );
  pen.ink(
    (to) => {
      to.moveTo(-0.053, BRIDGE);
      to.lineTo(0.053, BRIDGE);
    },
    { weight: 1.2, ink: 'mind' },
  );
  // the two holes the sound comes out of
  pen.ink(
    (to) => {
      for (const side of [-1, 1]) {
        to.moveTo(side * 0.067, 0.209);
        to.bezierCurveTo(side * 0.039, 0.204, side * 0.104, 0.3155, side * 0.072, 0.3155);
      }
    },
    { weight: 0.9, ink: 'mind' },
  );
}

/** The curl at the end of the neck. */
const scroll: Trace = (to) => {
  for (let i = 0; i <= 26; i++) {
    const [angle, radius] = [(i / 26) * 8.4 - 1.2, 0.037 - 0.03 * (i / 26)];
    const [x, y] = [Math.cos(angle) * radius, -0.536 + Math.sin(angle) * radius];
    if (i === 0) to.moveTo(x, y);
    else to.lineTo(x, y);
  }
};
