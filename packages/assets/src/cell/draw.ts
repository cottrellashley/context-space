import { ease, type Pen, TAU, type View } from '@hkp/engine';
import { bloom } from '../_shared/coming.ts';
import { type Dot, disc, flow, solid } from '../_shared/marks.ts';
import { oval } from '../_shared/oval.ts';
import { ruled } from '../_shared/ruled.ts';

const NUCLEUS = { x: -0.1, y: 0.01, rx: 0.19, ry: 0.175 };
/** Folded skins beside the nucleus: how far out each of them lies, and from which angle to which. */
const SKINS = [
  [1.28, -0.9, 0.9],
  [1.5, -0.7, 0.75],
  [1.72, -0.45, 0.6],
] as const;
/** Mitochondria, which burn the food: where they are, and how they lie. */
const FIRES = [
  [0.36, -0.16, 0.5],
  [0.33, 0.21, -0.5],
  [-0.3, -0.27, -0.45],
  [-0.12, 0.33, 0.15],
] as const;
const BUBBLES: readonly Dot[] = [
  [0.12, 0.34],
  [0.45, 0.03],
  [-0.42, 0.1],
  [0.06, -0.37],
];

/** Its edge, which is never quite still. */
function edge(seconds: number, size: number): Dot[] {
  return Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * TAU;
    const far = 1 + 0.05 * Math.sin(3 * a + 0.8 * seconds) + 0.03 * Math.sin(5 * a - 0.6 * seconds);
    return [0.58 * size * far * Math.cos(a), 0.47 * size * far * Math.sin(a)];
  });
}

export function draw(pen: Pen, { px, seconds, presence }: View): void {
  bloom(
    pen,
    presence,
    () => {
      const outside = edge(seconds, 1);
      const inside = edge(seconds, 0.92);
      solid(pen, (to) => flow(to, outside, true), 'life');
      pen.ink((to) => flow(to, outside, true), { weight: 1.15 });
      pen.ink((to) => flow(to, inside, true), { weight: 0.5 });

      const { x, y, rx, ry } = NUCLEUS;
      const nucleus = oval(x, y, rx, ry);
      pen.clear(nucleus);
      ruled(pen, nucleus, { angle: 0.7, gap: 0.042, weight: 0.55, strength: 0.7 });
      pen.ink(nucleus, { weight: 0.9 });
      pen.fill(disc(x + 0.038, y - 0.0285, 0.061));
      for (const [far, from, to] of SKINS) {
        pen.ink((sheet) => sheet.ellipse(x, y, rx * far, ry * far, 0, from, to), { weight: 0.6 });
      }

      // the folds inside them come as there is room to see them
      const folds = 0.044 * ease(px, 36, 56);
      for (const [cx, cy, lie] of FIRES) {
        pen.at({ x: cx, y: cy, size: 1, turn: lie + 0.1 * Math.sin(seconds + 9 * cx) }, () => {
          pen.ink(oval(0, 0, 0.078, 0.036), { weight: 0.7 });
          if (folds === 0) return;
          pen.ink(
            (to) => {
              for (let i = -2; i <= 2; i++) {
                to.moveTo(i * 0.024, -0.026);
                to.lineTo(i * 0.024, folds - 0.026);
              }
            },
            { weight: 0.5 },
          );
        });
      }
      pen.ink(
        (to) => {
          for (const [cx, cy] of BUBBLES) disc(cx, cy, 0.022)(to);
        },
        { weight: 0.55 },
      );
    },
    0.5,
  );
}
