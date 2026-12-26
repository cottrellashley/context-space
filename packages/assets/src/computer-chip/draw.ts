import { type Pen, TAU, type View } from '@hkp/engine';
import { box } from '../_shared/boxes.ts';
import { bloom } from '../_shared/coming.ts';
import { solid } from '../_shared/marks.ts';

/** Half the width of the package, and of the chip itself in the middle of it. */
const [PACKAGE, CHIP] = [0.33, 0.155];
/** How far out the legs reach. */
const LEGS = 0.47;
/** The legs of one side: how far each is from the middle where it leaves the package, and where its wire meets the chip. */
const WIRES = Array.from({ length: 8 }, (_, i) => {
  const across = i / 7 - 0.5;
  return { leg: across * 0.57, pad: across * 0.26 };
});

export function draw(pen: Pen, { presence }: View): void {
  bloom(pen, presence, () => chip(pen), 0.8);
}

/** The same again on each of the four sides. */
function onEachSide(pen: Pen, draw: () => void): void {
  for (let i = 0; i < 4; i++) pen.at({ x: 0, y: 0, size: 1, turn: (i * TAU) / 4 }, draw);
}

function chip(pen: Pen): void {
  onEachSide(pen, () =>
    pen.ink(
      (to) => {
        for (const { leg } of WIRES) {
          to.moveTo(leg, -PACKAGE);
          to.lineTo(leg, -LEGS);
        }
      },
      { weight: 1.5, ink: 'mind' },
    ),
  );
  const outside = box(-PACKAGE, -PACKAGE, 2 * PACKAGE, 2 * PACKAGE);
  solid(pen, outside, 'mind');
  pen.ink(outside, { weight: 1.15, ink: 'mind' });

  // the wires draw together from the legs to the edge of the chip
  onEachSide(pen, () =>
    pen.ink(
      (to) => {
        for (const { leg, pad } of WIRES) {
          to.moveTo(leg, -PACKAGE);
          to.lineTo(leg, -0.265);
          to.lineTo(pad, -0.2);
          to.lineTo(pad, -CHIP);
        }
      },
      { weight: 0.5, ink: 'mind' },
    ),
  );

  const inside = box(-CHIP, -CHIP, 2 * CHIP, 2 * CHIP);
  solid(pen, inside);
  // a fifth of the way from the middle to the edge, so that the last line of tone lies under the edge and not beside it
  const tone = { gap: CHIP / 5, weight: 0.55, strength: 0.9, ink: 'mind' };
  pen.hatch(box(-CHIP, -CHIP, 0.16, 2 * CHIP), { angle: 0, ...tone });
  pen.hatch(box(0.02, 0, 0.135, CHIP), { angle: TAU / 4, ...tone });
  pen.ink(
    (to) => {
      inside(to);
      to.moveTo(0.012, -CHIP);
      to.lineTo(0.012, CHIP);
      to.moveTo(0.012, 0);
      to.lineTo(CHIP, 0);
    },
    { weight: 0.9, ink: 'mind' },
  );
  // a mark in one corner says which leg is the first
  pen.ink((to) => to.arc(-0.27, -0.27, 0.022, 0, TAU), { weight: 0.7, ink: 'mind' });
}
