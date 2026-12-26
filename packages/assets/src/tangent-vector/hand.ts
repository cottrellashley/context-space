/** What a reader can do to it: move the point, turn the net, and bend it. */
import { clamp, type Hand, STEP } from '@hkp/engine';
import type { Dot } from '../_shared/marks.ts';
import { BEATS, beatNear, placeAt, velocityAt } from './curve.ts';
import type { tangentVector } from './facts.ts';
import { type Net, numbersOf, over, stepAt, turnedAbout } from './net.ts';

export interface Handled {
  /** Where the point is on the curve, in beats. */
  readonly at: number;
  /** For how many beats it still runs by itself. */
  readonly runs: number;
  readonly net: Net;
  /** How far the net is bent, from 0 to 1, and which of the two it is going to. */
  readonly bend: number;
  readonly bends: 0 | 1;
  /** The arrow's two numbers in the net. A lesson looks here to see what the reader has made of them. */
  readonly numbers: Dot;
  readonly holds: Hold | null;
}

/** What a finger has hold of, and how things were when it took hold. */
type Hold =
  | { readonly what: 'point'; readonly dx: number; readonly dy: number }
  | { readonly what: 'net'; readonly from: Dot; readonly net: Net };

/** So many beats go by in a second when the point runs by itself. */
const PACE = 1.6;
/** How long the net takes to bend, in seconds. */
const BENDING = 0.9;
/** How near to the point a finger has to come, in pixels, and how near it is to have the point and not the net. */
const REACH = 30;
const CLOSE = 0.08;
/** How small and how large the squares of the net can be made. */
const SMALL = 0.08;
const LARGE = 0.36;
/** With its numbers as near to 1 and 0 as this, the net falls into place along the arrow. */
const NEARLY = 0.05;

/** The numbers follow from the rest, and are worked out again whenever any of it has changed. */
const told = (is: Omit<Handled, 'numbers'>): Handled => ({
  ...is,
  numbers: numbersOf(is.net, is.bend, placeAt(is.at), velocityAt(is.at)),
});

const distance = ([a, b]: Dot, [c, d]: Dot): number => Math.hypot(a - c, b - d);

export const hand: Hand<typeof tangentVector.values, Handled> = {
  hint: 'Drag the point along the curve. Drag the net to turn it, and touch it to bend it.',
  start: told({
    at: 7.6,
    runs: BEATS,
    // when it is bent, its middle is in the middle of the curve
    net: { x: 0.325, y: 0, size: 0.17, turn: 0 },
    bend: 0,
    bends: 0,
    holds: null,
  }),
  runs: true,
  over: (is, x, y, { now, px }) => now.net > 0.5 || distance(placeAt(is.at), [x, y]) < REACH / px,
  on(is, gesture, { now }) {
    const point = placeAt(is.at);
    const onPoint = (x: number, y: number): boolean => now.net <= 0.5 || distance(point, [x, y]) < CLOSE;
    switch (gesture.kind) {
      case 'grab': {
        const { x, y } = gesture;
        const holds: Hold = onPoint(x, y)
          ? { what: 'point', dx: point[0] - x, dy: point[1] - y }
          : { what: 'net', from: [x, y], net: is.net };
        return { ...is, runs: 0, holds };
      }
      case 'drag':
        if (!is.holds) return is;
        return is.holds.what === 'point'
          ? told({ ...is, at: beatNear([gesture.x + is.holds.dx, gesture.y + is.holds.dy], is.at) })
          : told({ ...is, net: pulled(is, is.holds.net, is.holds.from, [gesture.x, gesture.y]) });
      case 'release':
        return { ...is, holds: null };
      case 'tap':
        return onPoint(gesture.x, gesture.y) ? { ...is, runs: BEATS } : { ...is, bends: is.bends ? 0 : 1 };
      case 'key':
        if (gesture.key === 'enter') return { ...is, bends: is.bends ? 0 : 1 };
        if (gesture.key === 'left') return told({ ...is, runs: 0, at: is.at - 0.25 });
        if (gesture.key === 'right') return told({ ...is, runs: 0, at: is.at + 0.25 });
        return is;
    }
  },
  step(is) {
    if (is.runs === 0 && is.bend === is.bends) return is;
    // it slows down before it stops
    const run = Math.min(is.runs, PACE * STEP * clamp(is.runs, 0.05, 1));
    const bend = clamp(is.bend + (is.bends ? STEP : -STEP) / BENDING);
    return told({ ...is, at: is.at + run, runs: is.runs - run, bend });
  },
};

/** The net, turned and stretched about the point so that what a finger took hold of is still under it. */
function pulled(is: Handled, net: Net, from: Dot, to: Dot): Net {
  const place = placeAt(is.at);
  const by = over([to[0] - place[0], to[1] - place[1]], [from[0] - place[0], from[1] - place[1]]);
  const size = net.size * Math.hypot(...by);
  if (size === 0) return is.net;
  const fit = clamp(size, SMALL, LARGE) / size;
  const next = turnedAbout(net, place, [by[0] * fit, by[1] * fit]);
  const arrow = velocityAt(is.at);
  if (distance(numbersOf(next, is.bend, place, arrow), [1, 0]) > NEARLY) return next;
  return turnedAbout(next, place, over(arrow, stepAt(next, is.bend, place)));
}
