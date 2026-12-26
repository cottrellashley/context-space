/** The rib of a leaf, its edge, and the veins that go from one to the other. */
import type { Dot } from '../_shared/marks.ts';

/** Where it hangs from its twig. */
export const TWIG: Dot = [-0.4, 0.52];

/** A line, as the place on it that is u of the way along. */
export type Line = (u: number) => Dot;

/** The rib, from the stalk to the tip. */
export const rib: Line = (u) => [-0.3 + 0.62 * u + 0.1 * Math.sin(u * Math.PI), 0.4 - 0.88 * u];

export type Side = 1 | -1;
/** The light comes from the upper left. */
export const LIGHT: Side = 1;
export const SHADE: Side = -1;

/** A place so far out from the rib, at u. */
export function beside(u: number, out: number): Dot {
  const [x, y] = rib(u);
  const [ax, ay] = rib(Math.max(0, u - 0.01));
  const [bx, by] = rib(Math.min(1, u + 0.01));
  const long = Math.hypot(bx - ax, by - ay);
  return [x + (out * (by - ay)) / long, y - (out * (bx - ax)) / long];
}

/** The edge, from the stalk to the tip. */
export const edge = (u: number, side: Side): Dot =>
  beside(u, side * 0.275 * Math.sin(Math.PI * Math.min(1, u) ** 0.72) ** 0.86);

/** How much nearer to the tip a vein comes to the edge than it leaves the rib. */
export const ONWARD = 0.154;

/** The vein that leaves the rib at a place on it, and bends towards the tip on its way out. */
export function vein(place: number, side: Side): Line {
  const [from, along, to] = [rib(place), rib(place + ONWARD), edge(place + ONWARD, side)];
  const bend: Dot = [
    (from[0] + to[0]) / 2 + (along[0] - from[0]) * 0.1,
    (from[1] + to[1]) / 2 + (along[1] - from[1]) * 0.02,
  ];
  return (u) => {
    const [a, b, c] = [(1 - u) ** 2, 2 * u * (1 - u), u * u];
    return [a * from[0] + b * bend[0] + c * to[0], a * from[1] + b * bend[1] + c * to[1]];
  };
}

/** Veins leave the rib at even distances. */
export const PLACES = Array.from({ length: 22 }, (_, i) => 0.0327 + 0.0373 * i);
/** Every third is a stout one, on both sides. The others are the tone of the side that is in the shade. */
export const STOUT = PLACES.filter((_, i) => i % 3 === 1 && i < 20);
export const FINE = PLACES.filter((place) => !STOUT.includes(place));
