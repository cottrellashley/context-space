/**
 * A net of coordinates. It is square to begin with, and it can be turned, stretched and bent.
 *
 * Places and arrows are taken as complex numbers here, because then a turn with a stretch is one multiplication. The
 * place with the coordinates a and b lies at `origin + side * (exp(k * w) - 1) / k`, where w is a - ib. The minus is there
 * because y runs down on a screen, and the second coordinate should run up. With no bend, as k goes to nothing, this is
 * `origin + side * w`. Bent all the way the lines are circles and rays, and the rays go once round.
 */
import { type Placement, TAU } from '@hkp/engine';
import type { Dot } from '../_shared/marks.ts';

/** Where the net's origin lies, how long the side of a square is there, and which way its first direction points. */
export type Net = Required<Placement>;

/** How many rays there are when it is bent all the way. */
export const RAYS = 12;

const times = ([a, b]: Dot, [c, d]: Dot): Dot => [a * c - b * d, a * d + b * c];
export const over = ([a, b]: Dot, [c, d]: Dot): Dot => {
  // never quite nothing, so that the middle of the rays, where there are no coordinates, does no harm
  const square = Math.max(c * c + d * d, 1e-9);
  return [(a * c + b * d) / square, (b * c - a * d) / square];
};
const sideOf = ({ size, turn }: Net): Dot => [size * Math.cos(turn), size * Math.sin(turn)];
const bentBy = (bend: number): number => (bend * TAU) / RAYS;

/** The place that has these two coordinates. */
export function placeIn(net: Net, bend: number, [a, b]: Dot): Dot {
  const k = bentBy(bend);
  // written with `expm1`, so that nothing is lost while the bend is still small
  const w: Dot =
    k < 1e-6
      ? [a, -b]
      : [
          (Math.expm1(k * a) * Math.cos(k * b) - 2 * Math.sin((k * b) / 2) ** 2) / k,
          (-Math.exp(k * a) * Math.sin(k * b)) / k,
        ];
  const [x, y] = times(sideOf(net), w);
  return [net.x + x, net.y + y];
}

/** The two coordinates of a place. */
export function coordinatesOf(net: Net, bend: number, [x, y]: Dot): Dot {
  const k = bentBy(bend);
  const [a, b] = over([x - net.x, y - net.y], sideOf(net));
  if (k < 1e-6) return [a, -b];
  return [Math.log(Math.hypot(1 + k * a, k * b)) / k, -Math.atan2(k * b, 1 + k * a) / k];
}

/**
 * One step of the net at a place: which way its first coordinate grows there, and how far it takes to grow by one. The
 * second grows a quarter turn to the left of that, and as far.
 */
export function stepAt(net: Net, bend: number, [x, y]: Dot): Dot {
  const k = bentBy(bend);
  const [a, b] = sideOf(net);
  return [a + k * (x - net.x), b + k * (y - net.y)];
}

/** The two numbers of an arrow at a place: how many steps it goes in each of the net's directions there. */
export function numbersOf(net: Net, bend: number, place: Dot, arrow: Dot): Dot {
  const [a, b] = over(arrow, stepAt(net, bend, place));
  return [a, -b];
}

/** The net turned and stretched about a place, both by one complex number. */
export function turnedAbout(net: Net, [x, y]: Dot, by: Dot): Net {
  const [dx, dy] = times([net.x - x, net.y - y], by);
  return {
    x: x + dx,
    y: y + dy,
    size: net.size * Math.hypot(...by),
    turn: net.turn + Math.atan2(by[1], by[0]),
  };
}
