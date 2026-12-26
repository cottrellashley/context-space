import { ease, mix, type Pen, type Sheet, seeded } from '@hkp/engine';
import type { Dot } from '../_shared/marks.ts';
import type { Leaf } from './grown.ts';

/** Leaves of about one size are drawn together. */
const SIZES = [0.58, 0.72, 0.87, 1.02];
const nearest = (size: number): number =>
  SIZES.reduce((best, one) => (Math.abs(one - size) < Math.abs(best - size) ? one : best));

/** Has no divisor in common with how many leaves there are, so it takes them all, now here and now there. */
const MIXED = 379;

/** Close to, there are two more beside each leaf, and all of them are smaller. This is how far they are from it. */
const chance = seeded(3);
const BESIDE: Dot[] = [];
const beside = (i: number): Dot => {
  while (BESIDE.length <= i) BESIDE.push([(chance() - 0.5) * 0.05, (chance() - 0.5) * 0.05]);
  return BESIDE[i]!;
};

interface How {
  readonly px: number;
  /** How far they have come out as the tree grows: twig by twig. */
  readonly grown: number;
  /** How far they have come out through the ages: all over it. */
  readonly evolved: number;
  /** Where the wind has taken a point. */
  readonly blown: (at: Dot) => Dot;
}

/** A dot that opens into a leaf with a point, as one comes closer. It is as large in both shapes. */
function leaf(to: Sheet, [x, y]: Dot, radius: number, turn: number, open: number): void {
  const [long, wide] = [radius * mix(1, 1.9, open), 1.33 * radius * mix(1, 0.72, open)];
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const at = (along: number, out: number): Dot => [x + along * c - out * s, y + along * s + out * c];
  const [back, front] = [-long * mix(1, 0.62, open), long * mix(1, 0.12, open)];
  to.moveTo(...at(-long, 0));
  to.bezierCurveTo(...at(back, wide), ...at(front, wide), ...at(long, 0));
  to.bezierCurveTo(...at(front, -wide), ...at(back, -wide), ...at(-long, 0));
  to.closePath();
}

/** Leaves point away from the middle of the crown, more or less. */
const other = seeded(4);
const TURNS: number[] = [];
const turned = ([x, y]: Dot, i: number): number => {
  while (TURNS.length <= i) TURNS.push((other() - 0.5) * 2.6);
  return Math.atan2(y + 0.05, x) + TURNS[i]!;
};

export function foliage(pen: Pen, leaves: readonly Leaf[], { px, grown, evolved, blown }: How): void {
  const n = leaves.length;
  const out = leaves.flatMap((leaf, i) =>
    i < grown * n && (i * MIXED) % n < evolved * n ? [{ ...leaf, i }] : [],
  );
  const radius = 0.72 * Math.max(0.48 / px, 1 / 85) * mix(1, 0.55, ease(px, 300, 700));
  const more = ease(px, 300, 600);
  if (more === 0) {
    for (const size of SIZES) {
      pen.dots(
        out.flatMap((leaf) => (nearest(leaf.size) === size ? blown(leaf.at) : [])),
        size * radius,
      );
    }
    return;
  }
  pen.fill((to) => {
    for (const { at, size, i } of out) {
      leaf(to, blown(at), nearest(size) * radius, turned(at, 3 * i), more);
      for (const k of [2 * i, 2 * i + 1]) {
        const one: Dot = [at[0] + beside(k)[0], at[1] + beside(k)[1]];
        leaf(to, blown(one), 0.7 * radius * more, turned(one, 3 * n + k), more);
      }
    }
  });
}
