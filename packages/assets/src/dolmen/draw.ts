import { clamp, ease, type Pen, type Trace, type View } from '@hkp/engine';
import { box } from '../_shared/boxes.ts';
import { about, nth, past, slow } from '../_shared/coming.ts';
import { type Dot, flow, pairs, solid } from '../_shared/marks.ts';

const GROUND = 0.445;

/** A stone: its outline, and how far across it the shade begins. */
type Stone = readonly [outline: readonly Dot[], shade: number];

/** The three that stand. The first is the one at the back. */
const UPRIGHTS: readonly Stone[] = [
  [pairs([0.02, -0.02, 0.16, -0.04, 0.17, 0.2, 0.15, 0.4, 0.01, 0.4, 0, 0.2]), 0.1],
  [pairs([-0.46, -0.06, -0.27, -0.07, -0.23, 0.18, -0.25, 0.44, -0.47, 0.44, -0.5, 0.16]), 0.55],
  [pairs([0.32, -0.06, 0.5, -0.05, 0.55, 0.18, 0.52, 0.44, 0.31, 0.44, 0.28, 0.18]), 0.45],
];
const CAPSTONE: Stone = [
  pairs([-0.66, -0.16, -0.4, -0.32, 0.04, -0.36, 0.46, -0.3, 0.7, -0.14, 0.5, -0.02, 0, -0.03, -0.5, 0]),
  0.62,
];
/** Where tufts of grass grow. */
const GRASS = [-0.7, -0.6, -0.14, -0.06, 0.62, 0.7];

export function draw(pen: Pen, { presence }: View): void {
  const come = (i: number): number => nth(presence, i, 4);

  // the uprights are raised out of the ground one after another, and they stay in it as far as their feet
  pen.within(box(-1, -1, 2, 1 + GROUND), () =>
    UPRIGHTS.forEach((upright, i) => {
      const up = slow(come(i));
      if (up > 0) pen.at({ x: 0, y: 0.54 * (1 - up), size: 1 }, () => stone(pen, upright));
    }),
  );
  // then the great stone is let down on them. It weighs tons, so it does not bounce
  const down = come(3);
  if (down > 0) {
    pen.at({ x: 0, y: -0.3 * (1 - ease(down)), size: 1 }, () =>
      about(pen, 0, -0.17, past(clamp(down / 0.3)), () => stone(pen, CAPSTONE)),
    );
  }

  const along = 0.76 * slow(presence * 2.5);
  const grown = ease(presence, 0.8, 1);
  pen.ink(
    (to) => {
      to.moveTo(-along, GROUND);
      to.lineTo(along, GROUND);
      for (const x of grown > 0 ? GRASS : []) {
        to.moveTo(x - 0.02 * grown, GROUND - 0.065 * grown);
        to.lineTo(x, GROUND);
        to.lineTo(x + 0.02 * grown, GROUND - 0.075 * grown);
      }
    },
    { weight: 0.8, ink: 'mind' },
  );
}

function stone(pen: Pen, [outline, shade]: Stone): void {
  const edge: Trace = (to) => flow(to, outline, true);
  const xs = outline.map(([x]) => x);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  solid(pen, edge, 'mind', 0.02);
  pen.within(edge, () =>
    pen.hatch(box(left + (right - left) * shade, -1, 1, 2), {
      angle: 0.95,
      gap: 0.036,
      weight: 0.55,
      strength: 0.85,
      ink: 'mind',
    }),
  );
  pen.ink(edge, { weight: 1.05, ink: 'mind' });
}
