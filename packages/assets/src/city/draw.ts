import { ease, type Pen, TAU, type View } from '@hkp/engine';
import { box } from '../_shared/boxes.ts';
import { nth, past, slow } from '../_shared/coming.ts';
import { solid } from '../_shared/marks.ts';

const GROUND = 0.44;

/** Every tower from left to right: where its left side is, how wide and how tall it is, and which of them it is to go up. */
const TOWERS: readonly (readonly [x: number, width: number, height: number, turn: number])[] = [
  [-0.66, 0.13, 0.276, 3],
  [-0.52, 0.12, 0.478, 8],
  [-0.39, 0.1, 0.35, 1],
  [-0.28, 0.15, 0.644, 5],
  [-0.12, 0.1, 0.423, 2],
  [-0.01, 0.17, 0.846, 7],
  [0.17, 0.12, 0.534, 4],
  [0.3, 0.15, 0.699, 6],
  [0.46, 0.1, 0.386, 0],
  [0.57, 0.12, 0.248, 9],
];
/** How much of a tower is its front. The rest is its side, which is in the shade. */
const FRONT = 0.55;
/** From one floor to the next, and how high a window is. */
const [FLOOR, WINDOW] = [0.055, 0.02];

export function draw(pen: Pen, { px, presence }: View): void {
  // windows would only be a smudge on a small tower, so they open as it grows
  const open = WINDOW * ease(px, 48, 72);

  TOWERS.forEach(([x, width, height, turn], i) => {
    const up = height * past(nth(presence, turn, TOWERS.length, 5));
    if (up <= 0) return;
    const top = GROUND - up;
    const tower = box(x, top, width, up);
    const edge = x + width * FRONT;
    solid(pen, tower, i % 3 === 0 ? 'mind' : undefined, 0);
    // their sides are ruled by turns level and upright, so that no two that stand together run into one
    const side = width * (1 - FRONT);
    const [angle, gap] = i % 2 === 0 ? [TAU / 4, side / 2] : [0, FLOOR / 2];
    pen.at({ x: edge, y: GROUND, size: 1 }, () =>
      pen.hatch(box(0, -up, side, up), { angle, gap, weight: 0.5, strength: 0.8, ink: 'mind' }),
    );
    pen.ink(
      (to) => {
        tower(to);
        to.moveTo(edge, top);
        to.lineTo(edge, GROUND);
      },
      { weight: 0.85, ink: 'mind' },
    );
    if (open > 0) {
      pen.fill((to) => {
        for (let y = top + 0.05; y < GROUND - 0.03; y += FLOOR) {
          for (const across of [0.13, 0.33]) to.rect(x + width * across, y, width * 0.09, open);
        }
      }, 'mind');
    }
  });

  const along = slow(presence * 2.5);
  const mast = 0.104 * ease(presence, 0.85, 1);
  pen.ink(
    (to) => {
      to.moveTo(-0.74 * along, GROUND);
      to.lineTo(0.76 * along, GROUND);
      if (mast > 0) {
        to.moveTo(0.075, -0.406);
        to.lineTo(0.075, -0.406 - mast);
      }
    },
    { ink: 'mind' },
  );
}
