import { ease, mix, type Pen, seeded } from '@hkp/engine';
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

export function foliage(pen: Pen, leaves: readonly Leaf[], { px, grown, evolved, blown }: How): void {
  const n = leaves.length;
  const out = leaves.flatMap((leaf, i) =>
    i < grown * n && (i * MIXED) % n < evolved * n ? [{ ...leaf, i }] : [],
  );
  const radius = 0.72 * Math.max(0.48 / px, 1 / 85) * mix(1, 0.55, ease(px, 300, 700));
  for (const size of SIZES) {
    pen.dots(
      out.flatMap((leaf) => (nearest(leaf.size) === size ? blown(leaf.at) : [])),
      size * radius,
    );
  }
  const more = ease(px, 300, 600);
  if (more === 0) return;
  pen.dots(
    out.flatMap(({ at: [x, y], i }) =>
      [2 * i, 2 * i + 1].flatMap((k) => blown([x + beside(k)[0], y + beside(k)[1]])),
    ),
    0.7 * radius * more,
  );
}
