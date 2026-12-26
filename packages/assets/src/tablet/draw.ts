import { clamp, ease, mix, type Pen, type Trace, type View } from '@hkp/engine';
import { box } from '../_shared/boxes.ts';
import { bloom, nth } from '../_shared/coming.ts';
import { flow, pairs, solid } from '../_shared/marks.ts';
import type { tablet } from './facts.ts';
import { COLUMNS, COUNT, drawPictures } from './pictures.ts';
import { drawWedges, LINES } from './wedges.ts';

const EDGE = pairs([-0.46, -0.36, 0, -0.42, 0.44, -0.37, 0.5, 0, 0.46, 0.36, 0, 0.42, -0.45, 0.37, -0.5, 0]);
const edge: Trace = (to) => flow(to, EDGE, true);

/** The signs lie between these, from top to bottom and from side to side. */
const [TOP, FOOT, SIDE] = [-0.36, 0.36, 0.47];

export function draw(pen: Pen, { px, now, presence }: View<typeof tablet.values>): void {
  // the clay is shaped first, and then it is written on
  const written = ease(presence, 0.3, 1);
  bloom(
    pen,
    clamp(presence * 2),
    () =>
      pen.at({ x: 0, y: 0, size: 1, turn: -0.06 }, () => {
        solid(pen, edge, 'mind');
        pen.within(edge, () => {
          signs(pen, px, now.wedges, written);
          shade(pen);
        });
        pen.ink(edge, { weight: 1.15, ink: 'mind' });
      }),
    0.4,
  );
}

/** The side that is turned from the light: the right and the foot. */
function shade(pen: Pen): void {
  pen.hatch(
    (to) => {
      to.moveTo(0.5, -0.5);
      to.lineTo(0.5, 0.5);
      to.lineTo(-0.5, 0.5);
      to.lineTo(-0.44, 0.35);
      to.quadraticCurveTo(0.3, 0.42, 0.42, -0.34);
      to.closePath();
    },
    { angle: 0.8, gap: 0.032, weight: 0.5, strength: 0.7, ink: 'mind' },
  );
}

/**
 * Pictures in boxes at first, and then lines of wedges. The change goes over the tablet as writing does, line by line
 * and from left to right: behind the reed are wedges, and in front of it the pictures are still there.
 */
function signs(pen: Pen, px: number, wedges: number, written: number): void {
  // a small tablet has room for four lines. The others come in at the foot as it grows
  const height = (FOOT - TOP) / mix(4, LINES, ease(px, 34, 54));
  const reed = Array.from({ length: LINES }, (_, line) => mix(-0.5, 0.5, nth(wedges, line, LINES, 1)));

  pen.within(box(-0.5, -0.5, 1, 0.5 + FOOT), () => {
    if (wedges < 1) {
      const untouched: Trace = (to) => {
        reed.forEach((x, line) => {
          to.rect(x, TOP + line * height, 0.5 - x, height);
        });
      };
      pen.within(untouched, () => {
        for (let row = 0; row < LINES / 2; row++) {
          drawPictures(pen, row, TOP + 2 * row * height, 2 * SIDE, 2 * height, (i) => nth(written, i, COUNT));
        }
        pen.ink(
          (to) => {
            for (let column = 1; column < COLUMNS; column++) {
              const x = (column / COLUMNS - 0.5) * 2 * SIDE;
              to.moveTo(x, TOP);
              to.lineTo(x, FOOT);
            }
          },
          { weight: 0.5, ink: 'mind' },
        );
      });
    }
    reed.forEach((x, line) => {
      const end = wedges < 1 ? x : mix(-0.5, 0.5, nth(written, line, LINES, 1));
      drawWedges(pen, line, TOP + line * height, height, end);
    });
  });

  pen.ink(
    (to) => {
      for (let line = 1; TOP + line * height < FOOT - 0.001; line++) {
        const y = TOP + line * height;
        // there was a line under every row of boxes already
        const end = line % 2 === 0 ? SIDE : Math.min(SIDE, reed[line]!);
        if (end <= -SIDE) continue;
        to.moveTo(-SIDE, y);
        to.lineTo(end, y);
      }
    },
    { weight: 0.5, ink: 'mind' },
  );
}
