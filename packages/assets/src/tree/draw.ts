import { clamp, ease, mix, type Pen, type Sheet, seeded, type View } from '@hkp/engine';
import { type Dot, flow, pairs } from '../_shared/marks.ts';
import { type Branch, grown, type Leaf } from './grown.ts';

const { branches: BRANCHES, leaves: LEAVES } = grown(9);
const CROWN = pairs([
  -0.46, -0.03, -0.44, -0.24, -0.22, -0.42, 0.06, -0.48, 0.34, -0.36, 0.52, -0.12, 0.5, 0.08, 0.2, 0.02, -0.1,
  0.04, -0.3, 0.08,
]);

/** How thick the trunk is, and how much of that is left after each fork. */
const TRUNK = 0.022;
const THINNER = 0.63;
const thick = (fork: number): number => TRUNK * THINNER ** fork;

/** Leaves of one size are drawn together. Each keeps its place in the order they come out in. */
const SIZES = [0.58, 0.72, 0.87, 1.02];
const nearest = (size: number): number =>
  SIZES.reduce((best, one) => (Math.abs(one - size) < Math.abs(best - size) ? one : best));
const BY_SIZE = SIZES.map((size) => ({
  size,
  leaves: LEAVES.flatMap((leaf, order) => (nearest(leaf.size) === size ? [{ ...leaf, order }] : [])),
}));

/** Close to, there are more leaves between these, and all of them are smaller. */
const chance = seeded(3);
const BETWEEN: readonly Leaf[] = LEAVES.flatMap(({ at: [x, y] }) =>
  Array.from({ length: 2 }, () => ({
    at: [x + (chance() - 0.5) * 0.05, y + (chance() - 0.5) * 0.05] as const,
    size: 0.7,
  })),
);

/** The branch as it is seen close to: a shape with two sides, round where it starts and thinner where it ends. */
function limb(to: Sheet, { from, bend, to: end }: Branch, start: number, tip: number): void {
  const lie = Math.atan2(end[1] - from[1], end[0] - from[0]);
  const beside = ([x, y]: Dot, width: number): Dot => [x - Math.sin(lie) * width, y + Math.cos(lie) * width];
  const middle = (start + tip) / 2;
  to.moveTo(...beside(from, start / 2));
  to.quadraticCurveTo(...beside(bend, middle / 2), ...beside(end, tip / 2));
  to.lineTo(...beside(end, -tip / 2));
  to.quadraticCurveTo(...beside(bend, -middle / 2), ...beside(from, -start / 2));
  to.arc(...from, start / 2, lie - Math.PI / 2, lie + Math.PI / 2, true);
  to.closePath();
}

/** Fork by fork from its foot, and then leaf by leaf. */
export function draw(pen: Pen, { px, seconds, presence }: View): void {
  /** It leans in the wind, the more the higher up, and no two parts of it together. */
  const blown = ([x, y]: Dot): Dot => {
    const wind = 0.013 * Math.sin(0.8 * seconds + 3 * y) + 0.005 * Math.sin(2.1 * seconds + 5 * x);
    return [0.94 * x + (0.5 - y) * wind, y];
  };

  pen.at({ x: 0, y: 0, size: 1.02 * mix(0.6, 1, ease(presence, 0.4, 1)) }, () =>
    pen.wash((to) => flow(to, CROWN, true), 'life', { shift: 0 }),
  );

  const stout = mix(0.5, 1, ease(presence, 0, 0.8));
  BRANCHES.forEach((branches, fork) => {
    const long = presence === 1 ? 1 : clamp(presence * 9.5 - fork);
    if (long === 0) return;
    const reached = ({ from, bend, to }: Branch): Branch => {
      const [a, b, c] = [blown(from), blown(bend), blown(to)];
      const along = (d: Dot): Dot => [mix(a[0], d[0], long), mix(a[1], d[1], long)];
      return { from: a, bend: along(b), to: along(c) };
    };
    const shown = branches.map(reached);
    pen.fill((to) => {
      for (const branch of shown) limb(to, branch, thick(fork) * stout, thick(fork + 1) * stout);
    });
    pen.ink(
      (to) => {
        for (const { from, bend, to: end } of shown) {
          to.moveTo(...from);
          to.quadraticCurveTo(...bend, ...end);
        }
      },
      { weight: Math.max(0.42, 3 * THINNER ** fork) * stout },
    );
  });

  const out = LEAVES.length * ease(presence, 0.62, 1);
  const radius = 0.72 * Math.max(0.48 / px, 1 / 85) * mix(1, 0.55, ease(px, 300, 700));
  for (const { size, leaves } of BY_SIZE) {
    pen.dots(
      leaves.flatMap(({ at, order }) => (order < out ? blown(at) : [])),
      size * radius,
    );
  }
  const more = ease(px, 300, 600);
  if (more > 0 && out > 0) {
    pen.dots(
      BETWEEN.slice(0, Math.floor(2 * out)).flatMap(({ at }) => blown(at)),
      0.7 * radius * more,
    );
  }
}
