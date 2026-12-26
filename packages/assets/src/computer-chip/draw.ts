import { ease, type Pen, TAU, type View } from '@hkp/engine';
import { box } from '../_shared/boxes.ts';
import { bloom } from '../_shared/coming.ts';
import { disc, solid } from '../_shared/marks.ts';
import { CHIP, CUTS, MIDDLE, ROW } from './blocks.ts';

/** Half the width of the package, and how far out its legs reach. */
const [PACKAGE, LEGS] = [0.33, 0.47];
/** The legs of one side: how far each is from the middle where it leaves the package, and where its wire meets the chip. */
const WIRES = Array.from({ length: 8 }, (_, i) => {
  const across = i / 7 - 0.5;
  return { leg: across * 0.57, pad: across * 0.26 };
});

export function draw(pen: Pen, { px, presence }: View): void {
  bloom(pen, presence, () => chip(pen, px), 0.8);
}

/** The same again on each of the four sides. */
function onEachSide(pen: Pen, draw: () => void): void {
  for (let i = 0; i < 4; i++) pen.at({ x: 0, y: 0, size: 1, turn: (i * TAU) / 4 }, draw);
}

function chip(pen: Pen, px: number): void {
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
  inside(pen, px);
  // a mark in one corner of the package says which leg is the first, and the wires go under it
  const mark = disc(-0.27, -0.27, 0.022);
  solid(pen, mark, 'mind', 0);
  pen.ink(mark, { weight: 0.7, ink: 'mind' });
}

/** The chip itself. From far away it has three blocks. */
function inside(pen: Pen, px: number): void {
  const edge = box(-CHIP, -CHIP, 2 * CHIP, 2 * CHIP);
  solid(pen, edge);
  const tone = { gap: ROW, weight: 0.55, strength: 0.9, ink: 'mind' };
  pen.hatch(box(-CHIP, -CHIP, MIDDLE + CHIP, 2 * CHIP), { angle: 0, ...tone });
  pen.hatch(box(MIDDLE, 0, CHIP - MIDDLE, CHIP), { angle: TAU / 4, ...tone });
  pen.ink(
    (to) => {
      for (const { x, y, dx, dy, part } of CUTS) {
        // it is drawn as soon as there is room between it and the next, in pixels
        const much = ease(part * px, 9, 12);
        if (much === 0) continue;
        to.moveTo(x, y);
        to.lineTo(x + dx * much, y + dy * much);
      }
    },
    { weight: 0.5, ink: 'mind' },
  );
  pen.ink(
    (to) => {
      edge(to);
      to.moveTo(MIDDLE, -CHIP);
      to.lineTo(MIDDLE, CHIP);
      to.moveTo(MIDDLE, 0);
      to.lineTo(CHIP, 0);
    },
    { weight: 0.9, ink: 'mind' },
  );

  // every wire ends on a small square of metal
  const side = 0.014 * ease(px, 240, 400);
  if (side > 0) {
    onEachSide(pen, () => {
      for (const { pad } of WIRES) {
        const square = box(pad - side / 2, -CHIP, side, side);
        solid(pen, square, 'mind', 0);
        pen.ink(square, { weight: 0.5, ink: 'mind' });
      }
    });
  }
}
