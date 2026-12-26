/** The net of coordinates, and the arrow's two numbers in it. */
import { clamp, ease, mix, type Pen, TAU } from '@hkp/engine';
import type { Dot } from '../_shared/marks.ts';
import type { Handled } from './hand.ts';
import { coordinatesOf, placeIn, RAYS, stepAt } from './net.ts';

/** How far from the middle of the picture the net is still whole, and where it has thinned to nothing. */
const [WHOLE, NOTHING] = [0.36, 0.62];
/** How many lines there are on each side of the origin before it is bent. */
const LINES = 10;

/**
 * The net, which spreads out from the point as there comes to be more of it. Its lines thin out towards the edge of the
 * picture, and where they crowd together. While it is being bent there is a gap in it, as in a fan that is not yet
 * open all the way, and the gap is always on the side away from the point.
 */
export function mesh(pen: Pen, { net, bend }: Handled, from: Dot, much: number): void {
  const [, middle] = coordinatesOf(net, bend, from);
  const half = RAYS / 2;
  const gap = 1 - ease(bend, 0.8, 1);
  const reach = 1.5 * much;
  const weightAt = (place: Dot, across: number): number =>
    0.45 *
    (1 - ease(Math.hypot(...place), WHOLE, NOTHING)) *
    (1 - ease(Math.hypot(place[0] - from[0], place[1] - from[1]), reach - 0.4, reach)) *
    ease(Math.hypot(...stepAt(net, bend, place)), 0.02, 0.06) *
    (1 - gap * ease(Math.abs(across - middle), half - 1.5, half));
  const line = (along: (u: number) => Dot): void => {
    const points: number[] = [];
    const weights: number[] = [];
    for (let i = 0; i <= 120; i++) {
      const coordinates = along(i / 120);
      const place = placeIn(net, bend, coordinates);
      points.push(...place);
      weights.push(weightAt(place, coordinates[1]));
    }
    pen.swell(points, (i) => weights[i]!, 'maths');
  };
  for (let k = -LINES; k <= LINES; k++) line((u) => [k, middle + mix(-half, half, u)]);
  for (let k = Math.ceil(middle - half); k < middle + half; k++) line((u) => [mix(-LINES, LINES, u), k]);
}

/** The arrow goes across a box. Its two numbers are the sides of that box, in steps of the net. */
export function box(
  pen: Pen,
  { net, bend, numbers: [m] }: Handled,
  place: Dot,
  tip: Dot,
  much: number,
): void {
  const [a, b] = stepAt(net, bend, place);
  const [first, then] = [clamp(2 * much), clamp(2 * much - 1)];
  pen.ink(
    (to) => {
      for (const corner of [
        [place[0] + m * a, place[1] + m * b] as Dot,
        [tip[0] - m * a, tip[1] - m * b] as Dot,
      ]) {
        to.moveTo(...place);
        to.lineTo(mix(place[0], corner[0], first), mix(place[1], corner[1], first));
        if (then === 0) continue;
        to.moveTo(...corner);
        to.lineTo(mix(corner[0], tip[0], then), mix(corner[1], tip[1], then));
      }
    },
    { ink: 'maths', dash: [2, 3], weight: 0.8 },
  );
}

/** A number, where its middle is, and how far it reaches from there to each side and up and down. */
export interface Label {
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly wide: number;
  readonly high: number;
}

/**
 * Where the two numbers stand: outside the box, each by the side that it counts. The first is always below it and the
 * second always beside it, as the net lies, so that they do not change places when one of them turns negative.
 */
export function labelsOf(
  { net, bend, numbers: [m, n] }: Handled,
  place: Dot,
  tip: Dot,
  much: number,
): Label[] {
  const high = 0.029 * ease(much, 0.6, 1);
  if (high < 0.002) return [];
  const [a, b] = stepAt(net, bend, place);
  const step = Math.hypot(a, b);
  const [e, f]: Dot = [a / step, b / step];
  const near: Dot = [place[0] + m * a, place[1] + m * b];
  const far: Dot = [tip[0] - m * a, tip[1] - m * b];
  return [
    labelBy(m, n >= 0 ? [place, near] : [far, tip], [-f, e], high, place),
    labelBy(n, m >= 0 ? [near, tip] : [place, far], [e, f], high, place),
  ];
}

/** A number by the middle of a line, just so far out that it touches neither the line nor the point. */
function labelBy(
  value: number,
  [from, to]: readonly [Dot, Dot],
  [e, f]: Dot,
  high: number,
  point: Dot,
): Label {
  const text = value.toFixed(1).replace('-0.0', '0.0').replace('-', '−');
  const wide = high * (0.48 * text.length + 0.2);
  const [x, y] = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  const [p, q] = [x - point[0], y - point[1]];
  // the shorter the line, the nearer the number is to the point, and the more it has to keep out of its way
  const beside = Math.abs(p * f - q * e) - Math.abs(f) * wide - Math.abs(e) * high;
  const room = 0.04 * (1 - ease(beside, 0, 0.04)) - (p * e + q * f);
  const off = Math.max(0.012, room) + Math.abs(e) * wide + Math.abs(f) * high * 0.84;
  return { text, x: x + e * off, y: y + f * off, wide, high };
}

/** The numbers, on paper that is cleared for them. */
export function write(pen: Pen, labels: readonly Label[]): void {
  for (const { text, x, y, wide, high } of labels) {
    pen.clear((sheet) => sheet.ellipse(x, y, wide, high, 0, 0, TAU));
    pen.letters(text, x, y, { size: 2 * high });
  }
}

/** How much there may be of a mark at a place, so that no number cuts it in two: nothing under one, all of it further off. */
export const besides = (labels: readonly Label[], [u, v]: Dot): number =>
  Math.min(
    1,
    ...labels.map(({ x, y, wide, high }) => ease(Math.hypot((u - x) / wide, (v - y) / high), 1.2, 1.7)),
  );
