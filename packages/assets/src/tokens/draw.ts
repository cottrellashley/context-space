import { type Pen, TAU, type Trace, type View } from '@hkp/engine';
import { about, nth, past } from '../_shared/coming.ts';
import { disc, pairs, poly, shade, solid } from '../_shared/marks.ts';

/** The tokens in the order they come, each with the point it grows from. */
const TOKENS: readonly { readonly at: readonly [x: number, y: number]; readonly draw: (pen: Pen) => void }[] =
  [
    { at: [-0.3, -0.04], draw: cone },
    { at: [0.28, -0.22], draw: ball },
    { at: [-0.27, 0.34], draw: flatDisc },
    { at: [0.32, 0.46], draw: pyramid },
  ];

export function draw(pen: Pen, { presence }: View): void {
  TOKENS.forEach(({ at: [x, y], draw }, i) => {
    const size = past(nth(presence, i, TOKENS.length));
    if (size > 0) about(pen, x, y, size, () => draw(pen));
  });
}

/** A shape of clay: its wash, and its contour. */
function clay(pen: Pen, shape: Trace): void {
  solid(pen, shape, 'maths', 0.02);
  pen.ink(shape, { weight: 1.05, ink: 'maths' });
}

function cone(pen: Pen): void {
  const whole: Trace = (to) => {
    to.moveTo(-0.3, -0.46);
    to.lineTo(-0.06, -0.04);
    to.quadraticCurveTo(-0.3, 0.06, -0.54, -0.04);
    to.closePath();
  };
  const dark = pairs([-0.3, -0.46, -0.06, -0.04, -0.06, 0.1, -0.21, 0.1]);
  clay(pen, whole);
  pen.within(whole, () =>
    pen.hatch((to) => poly(to, dark), { angle: 0.4, gap: 0.034, weight: 0.5, strength: 0.8, ink: 'maths' }),
  );
}

function ball(pen: Pen): void {
  const round = disc(0.28, -0.22, 0.2);
  clay(pen, round);
  pen.within(round, () =>
    pen.hatch(shade(0.23, -0.27, 0.2), { angle: 0.7, gap: 0.032, weight: 0.5, strength: 0.85, ink: 'maths' }),
  );
  pen.ink(
    (to) => {
      to.moveTo(0.1, -0.24);
      to.quadraticCurveTo(0.28, -0.14, 0.47, -0.24);
    },
    { weight: 0.6, ink: 'maths' },
  );
}

/** A flat round one, with a cross cut into it. */
function flatDisc(pen: Pen): void {
  const [x, y, across, deep] = [-0.27, 0.26, 0.23, 0.12];
  const rim: Trace = (to) => {
    to.moveTo(x - across, y);
    to.lineTo(x - across, y + 0.08);
    to.ellipse(x, y + 0.08, across, deep, 0, TAU / 2, 0, true);
    to.lineTo(x + across, y);
    to.closePath();
  };
  clay(pen, rim);
  pen.hatch(rim, { angle: TAU / 4, gap: 0.034, weight: 0.5, strength: 0.8, ink: 'maths' });
  clay(pen, (to) => to.ellipse(x, y, across, deep, 0, 0, TAU));
  pen.ink(
    (to) => {
      to.moveTo(-0.45, y);
      to.lineTo(-0.09, y);
      to.moveTo(x, 0.165);
      to.lineTo(x, 0.355);
    },
    { weight: 0.7, ink: 'maths' },
  );
}

/** Four faces, of which two are seen. */
function pyramid(pen: Pen): void {
  const [light, dark] = [pairs([0.3, 0.1, 0.1, 0.42, 0.36, 0.48]), pairs([0.3, 0.1, 0.36, 0.48, 0.54, 0.34])];
  clay(pen, (to) => poly(to, light));
  clay(pen, (to) => poly(to, dark));
  pen.hatch((to) => poly(to, dark), { angle: -0.6, gap: 0.034, weight: 0.55, strength: 0.9, ink: 'maths' });
}
