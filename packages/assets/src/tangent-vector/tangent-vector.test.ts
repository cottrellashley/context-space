import { type Moment, STEP, valuesOf } from '@hkp/engine';
import { shoot } from '@hkp/engine/testing';
import { describe, expect, it } from 'vitest';
import type { Dot } from '../_shared/marks.ts';
import { BEATS, beatNear, placeAt, velocityAt } from './curve.ts';
import { tangentVector } from './facts.ts';
import { type Handled, hand } from './hand.ts';
import asset from './index.ts';
import { coordinatesOf, type Net, numbersOf, placeIn, stepAt } from './net.ts';
import { MANY, strayAt } from './sheaf.ts';

const momentAt = (complexity: number): Moment<typeof tangentVector.values> => ({
  now: valuesOf(tangentVector, [0, 0], 300, complexity) as typeof tangentVector.values,
  ago: 0,
  span: [0, 0],
  seconds: 0,
});

const near = (a: Dot, b: Dot, by = 1e-6): void => {
  expect(a[0]).toBeCloseTo(b[0], -Math.log10(by));
  expect(a[1]).toBeCloseTo(b[1], -Math.log10(by));
};

/** How fast something with two numbers changes at a time, from a little before it to a little after. */
const rateOf = (at: (time: number) => Dot, h = 1e-4): Dot => {
  const [before, after] = [at(-h), at(h)];
  return [(after[0] - before[0]) / (2 * h), (after[1] - before[1]) / (2 * h)];
};

const NETS: readonly { readonly net: Net; readonly bend: number }[] = [
  { net: { x: 0.3, y: 0, size: 0.17, turn: 0 }, bend: 0 },
  { net: { x: -0.1, y: 0.2, size: 0.11, turn: 2.2 }, bend: 0 },
  { net: { x: 0.3, y: 0, size: 0.17, turn: 0.3 }, bend: 0.4 },
  { net: { x: 0.3, y: 0, size: 0.17, turn: 0 }, bend: 1 },
];

describe('tangent-vector', () => {
  it('has the velocity of the point for its arrow', () => {
    for (let beat = 0; beat < BEATS; beat += 0.7) {
      near(
        velocityAt(beat),
        rateOf((time) => placeAt(beat + time)),
      );
    }
    near(placeAt(0), placeAt(BEATS), 1e-9);
  });

  it('is shared by every one of the other curves, however far they have come apart', () => {
    for (const apart of [0, 0.3, 1]) {
      for (let which = 0; which < MANY; which++) {
        near(strayAt(which, 4.2, 0, apart), placeAt(4.2), 1e-9);
        near(
          rateOf((time) => strayAt(which, 4.2, time, apart)),
          velocityAt(4.2),
        );
      }
    }
  });

  it('has for its two numbers the rates of the two coordinates, along any curve and in any net', () => {
    for (const { net, bend } of NETS) {
      const numbers = numbersOf(net, bend, placeAt(9.1), velocityAt(9.1));
      for (let which = 0; which < MANY; which++) {
        near(
          rateOf((time) => coordinatesOf(net, bend, strayAt(which, 9.1, time, 1))),
          numbers,
          1e-5,
        );
      }
    }
  });

  it('is made again out of its two numbers', () => {
    for (const { net, bend } of NETS) {
      const place = placeAt(2);
      const [m, n] = numbersOf(net, bend, place, velocityAt(2));
      const [a, b] = stepAt(net, bend, place);
      // the second direction is a quarter turn to the left, and y runs down
      near([m * a + n * b, m * b - n * a], velocityAt(2), 1e-9);
      near(placeIn(net, bend, coordinatesOf(net, bend, place)), place, 1e-9);
    }
  });
});

describe('tangent-vector drawn', () => {
  it('has a bead at every beat, wherever the point is', async () => {
    const px = 300;
    const [left, , top] = tangentVector.bounds!;
    /** How much ink there is in the few pixels round a place, on a curve that is a pixel or two wide. */
    const inkAt = async (at: number, [x, y]: Dot): Promise<number> => {
      const picture = await shoot(asset, { px, margin: 0, hand: { ...hand.start, at } });
      const corner = [(x - left) * px - 3, (y - top) * px - 3].map(Math.round) as unknown as Dot;
      const { data } = picture.getContext('2d').getImageData(...corner, 6, 6);
      return data.filter((value, i) => i % 4 === 0 && value < 128).length;
    };
    const line = await inkAt(2, placeAt(8.5));
    for (const at of [2, 2.8, 3, 3.2]) expect(await inkAt(at, placeAt(9))).toBeGreaterThan(1.4 * line);
  });
});

describe('tangent-vector in a hand', () => {
  const moment = momentAt(1);

  /** A finger goes from one place to another in ten moves. */
  function dragged(from: Handled, [x, y]: Dot, [u, v]: Dot, at = moment): Handled {
    let is = hand.on(from, { kind: 'grab', x, y }, at);
    for (let i = 1; i <= 10; i++) {
      const [p, q] = [x + ((u - x) * i) / 10, y + ((v - y) * i) / 10];
      is = hand.on(is, { kind: 'drag', x: p, y: q, dx: (u - x) / 10, dy: (v - y) / 10 }, at);
    }
    return hand.on(is, { kind: 'release', x: u, y: v, vx: 0, vy: 0 }, at);
  }
  /** Until nothing moves any more. */
  function settled(from: Handled): Handled {
    let is = from;
    for (let i = 0; i < 20 / STEP; i++) {
      const next = hand.step!(is, moment);
      if (next === is) return is;
      is = next;
    }
    throw new Error('It never comes to rest.');
  }

  it('runs round once by itself, and is at rest again where it was', () => {
    const is = settled(hand.start);
    expect(is.at).toBeCloseTo(hand.start.at + BEATS, 9);
    near(is.numbers, hand.start.numbers, 1e-9);
  });

  it('keeps the point on the curve, as near to the finger as it can be', () => {
    const to = placeAt(9);
    const is = dragged(hand.start, placeAt(hand.start.at), to, momentAt(0));
    near(placeAt(is.at), to, 1e-3);
    // a finger that is suddenly on the other side does not make the point leap there
    expect(Math.abs(beatNear(placeAt(9), 3) - 3)).toBeLessThan(1.3);
  });

  it('turns the net about the point, and the arrow stays as it is', () => {
    const start = settled(hand.start);
    const [from, to] = [[0.2, 0.3] as Dot, [-0.1, 0.35] as Dot];
    const before = coordinatesOf(start.net, start.bend, from);
    const is = dragged(start, from, to);
    near(coordinatesOf(is.net, is.bend, to), before);
    expect(is.at).toBe(start.at);
    expect(Math.hypot(is.numbers[0] - start.numbers[0], is.numbers[1] - start.numbers[1])).toBeGreaterThan(
      0.1,
    );
  });

  it('changes its numbers when the net is touched and bends, and has them back when it is touched again', () => {
    const start = settled(hand.start);
    const touch = { kind: 'tap', x: 0.3, y: 0.3 } as const;
    const bent = settled(hand.on(start, touch, moment));
    expect(bent.bend).toBe(1);
    expect(
      Math.hypot(bent.numbers[0] - start.numbers[0], bent.numbers[1] - start.numbers[1]),
    ).toBeGreaterThan(1);
    near(settled(hand.on(bent, touch, moment)).numbers, start.numbers, 1e-9);
  });

  it('tells a lesson when the net has been turned so that the numbers are 1 and 0', () => {
    for (const bend of [0, 1] as const) {
      const start = { ...settled(hand.start), bend, bends: bend };
      const place = placeAt(start.at);
      const arrow = velocityAt(start.at);
      // a finger takes the net one step from the point, and brings it to within a few pixels of the arrow's tip
      const step = stepAt(start.net, bend, place);
      const from: Dot = [place[0] + step[0], place[1] + step[1]];
      const is = dragged(start, from, [place[0] + arrow[0] + 0.005, place[1] + arrow[1] - 0.004]);
      near(is.numbers, [1, 0], 1e-9);
    }
  });

  it('is one plain value, that can be kept and gone on with', () => {
    const is = dragged(hand.start, [0.2, 0.3], [0, 0.4]);
    expect(settled(JSON.parse(JSON.stringify(is)))).toEqual(settled(is));
  });
});
