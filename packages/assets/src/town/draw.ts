import type { Pen, Trace, View } from '@hkp/engine';
import { type Box, box } from '../_shared/boxes.ts';
import { built } from '../_shared/coming.ts';
import { pairs, poly, solid } from '../_shared/marks.ts';

/** A block of mud brick that leans in as it goes up: half its width at the foot, its top, its foot, and how far it leans. */
type Block = readonly [half: number, top: number, foot: number, lean: number];

/** The steps of the ziggurat, from the top one down, so that each stands behind the one below it. */
const STEPS: readonly Block[] = [
  [0.24, -0.34, -0.14, 0.035],
  [0.4, -0.14, 0.09, 0.035],
  [0.58, 0.09, 0.38, 0.035],
];
/** The house of the god on top, and its door. */
const SHRINE: Block = [0.1, -0.48, -0.34, 0.01];
const SHRINE_DOOR: Box = [-0.025, -0.43, 0.05, 0.09];

const STAIR = pairs([-0.055, -0.34, 0.055, -0.34, 0.1, 0.38, -0.1, 0.38]);

const HOUSES: readonly Box[] = [
  [-0.72, 0.24, 0.2, 0.2],
  [-0.56, 0.3, 0.16, 0.14],
  [0.5, 0.26, 0.18, 0.18],
  [0.36, 0.32, 0.17, 0.12],
];
const GROUND = 0.44;

export function draw(pen: Pen, { presence }: View): void {
  built(pen, presence, () => town(pen), -0.52, 0.48);
}

const block =
  ([half, top, foot, lean]: Block): Trace =>
  (to) =>
    poly(to, pairs([lean - half, top, half - lean, top, half, foot, -half, foot]));

function town(pen: Pen): void {
  for (const step of STEPS) {
    const [half, top, foot, lean] = step;
    solid(pen, block(step), 'mind', 0);
    // the side that is turned from the light begins a quarter of the way from the middle to the edge
    const height = foot - top;
    const shaded = pairs([0.24 * half, 0, half - lean, 0, half, height, 0.24 * half, height]);
    pen.at({ x: 0, y: top, size: 1 }, () =>
      pen.hatch((to) => poly(to, shaded), {
        angle: 0,
        gap: height / Math.round(height / 0.036),
        weight: 0.55,
        strength: 0.85,
        ink: 'mind',
      }),
    );
    // buttresses all along the wall, on both sides of the stair
    pen.ink(
      (to) => {
        for (let x = 0.135; x < half - lean - 0.02; x += 0.085) {
          for (const side of [-x, x]) {
            to.moveTo(side, top + 0.03);
            to.lineTo(side, foot - 0.02);
          }
        }
      },
      { weight: 0.5, ink: 'mind' },
    );
    pen.ink(block(step), { ink: 'mind' });
  }

  solid(pen, block(SHRINE), 'mind', 0);
  pen.ink(block(SHRINE), { ink: 'mind' });
  pen.fill(box(...SHRINE_DOOR), 'mind');

  const stair: Trace = (to) => poly(to, STAIR);
  solid(pen, stair);
  pen.hatch(stair, { angle: 0, gap: 0.032, weight: 0.6, ink: 'mind' });
  pen.ink(stair, { weight: 0.9, ink: 'mind' });

  for (const house of HOUSES) {
    const [x, y, width, height] = house;
    solid(pen, box(...house));
    const side = box(x + width * 0.6, y, width * 0.4, height);
    pen.hatch(side, { angle: 0, gap: 0.036, weight: 0.5, strength: 0.8, ink: 'mind' });
    pen.ink(box(...house), { weight: 0.85, ink: 'mind' });
    pen.fill(box(x + width * 0.22, y + height * 0.45, width * 0.2, height * 0.55), 'mind');
  }

  pen.ink(
    (to) => {
      to.moveTo(-0.78, GROUND);
      to.lineTo(0.78, GROUND);
    },
    { ink: 'mind' },
  );
}
