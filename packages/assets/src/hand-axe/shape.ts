import { seeded } from '@hkp/engine';
import { pairs } from '../_shared/marks.ts';

/** Places on its edge, from the point round by the right. */
export const EDGE = pairs([
  0.02, -0.5, 0.13, -0.34, 0.22, -0.14, 0.285, 0.1, 0.25, 0.32, 0.1, 0.46, -0.08, 0.48, -0.24, 0.36, -0.29,
  0.14, -0.22, -0.12, -0.1, -0.36,
]);
/** The same places on the stone it is made from. */
export const ROUGH = pairs([
  0.04, -0.49, 0.18, -0.43, 0.27, -0.2, 0.295, 0.1, 0.26, 0.33, 0.12, 0.47, -0.08, 0.49, -0.25, 0.38, -0.305,
  0.14, -0.28, -0.17, -0.13, -0.44,
]);
/** The ridge that is left along its middle, from the top down. */
export const RIDGE = pairs([0.02, -0.36, 0.055, -0.12, 0.035, 0.1, -0.03, 0.27]);
/** From each place on the edge a line can be drawn to the ridge. This is where on the ridge it comes to. */
export const MEETS = [0, 0, 1, 2, 3, 3, 3, 3, 2, 1, 0];

/** The places the first ones were struck at. The other end was left as it was, and fits the hand. */
export const AT_FIRST = [0, 1, 2, 3, 10];

export interface Grain {
  /** The piece it is on, which comes off between this place on the edge and the next. */
  readonly place: number;
  /** How far it is from the one place to the other, and how far in from the edge to the ridge. */
  readonly along: number;
  readonly inward: number;
  /** 0 is always there. 1 and 2 come in between those as one comes closer. */
  readonly close: number;
}

/** How far in from the edge a share of a piece reaches that is so long at the edge and so long at the ridge. */
const reach = (share: number, outer: number, inner: number): number =>
  Math.abs(inner - outer) < 1e-6
    ? share
    : (Math.sqrt(outer ** 2 + share * (inner ** 2 - outer ** 2)) - outer) / (inner - outer);

/** The skin of the stone, which is drawn as grain. There is more of it near the edge, where the stone turns away. */
export const GRAINS: readonly Grain[] = (() => {
  const chance = seeded(5);
  return ROUGH.flatMap((a, place) => {
    const next = (place + 1) % ROUGH.length;
    const [b, c, d] = [ROUGH[next]!, RIDGE[MEETS[place]!]!, RIDGE[MEETS[next]!]!];
    const [outer, inner] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(d[0] - c[0], d[1] - c[1])];
    const deep = Math.hypot(a[0] + b[0] - c[0] - d[0], a[1] + b[1] - c[1] - d[1]) / 2;
    const many = Math.round(1380 * (outer + inner) * deep);
    return Array.from({ length: many }, (_, i) => ({
      place,
      // a step along that does not bring them into lines, and a little of chance
      along: (0.618 * Math.floor(i / 3) + (i % 3) / 3 + 0.25 * chance()) % 1,
      inward: reach(((i + chance()) / many) ** 1.2, outer, inner),
      close: i % 3,
    }));
  });
})();
