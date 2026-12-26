import { ease, mix, type Pen, type View } from '@hkp/engine';
import { type Dot, flow, pairs } from '../_shared/marks.ts';
import type { tree } from './facts.ts';
import { FIRST, grown, MODERN, turning } from './grown.ts';
import { foliage } from './leaves.ts';
import { wood } from './wood.ts';

const SEED = 9;
const [FIRST_TREE, MODERN_TREE] = [grown(SEED, FIRST), grown(SEED, MODERN)];
/** What is green of the first trees and of ours, from the left over the top and back below, point for point. */
const FIRST_CROWN = pairs([
  -0.29, -0.17, -0.3, -0.31, -0.19, -0.44, 0.02, -0.52, 0.19, -0.46, 0.3, -0.31, 0.3, -0.13, 0.13, -0.19, 0,
  -0.17, -0.13, -0.2,
]);
const MODERN_CROWN = pairs([
  -0.46, -0.03, -0.44, -0.24, -0.22, -0.42, 0.06, -0.48, 0.34, -0.36, 0.52, -0.12, 0.5, 0.08, 0.2, 0.02, -0.1,
  0.04, -0.3, 0.08,
]);

export function draw(pen: Pen, { px, seconds, presence, now }: View<typeof tree.values>): void {
  const { modern } = now;
  const shape = turning(FIRST_TREE, MODERN_TREE, modern);
  /** It leans in the wind, the more the higher up, and no two parts of it together. */
  const blown = ([x, y]: Dot): Dot => {
    const wind = 0.013 * Math.sin(0.8 * seconds + 3 * y) + 0.005 * Math.sin(2.1 * seconds + 5 * x);
    return [0.94 * x + (0.5 - y) * wind, y];
  };

  const crown = FIRST_CROWN.map(([x, y], i): Dot => {
    const [u, v] = MODERN_CROWN[i]!;
    return [mix(x, u, modern), mix(y, v, modern)];
  });
  pen.at({ x: 0, y: 0, size: 1.02 * mix(0.6, 1, ease(presence, 0.4, 1)) }, () =>
    pen.wash((to) => flow(to, crown, true), 'life', { shift: 0 }),
  );
  wood(pen, shape, { px, presence, modern, blown });
  foliage(pen, shape.leaves, {
    px,
    grown: ease(presence, 0.62, 1),
    evolved: ease(modern, 0.3, 1),
    blown,
  });
}
