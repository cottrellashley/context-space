import { describe, expect, it } from 'vitest';
import { quick, round, where } from './forms/orbit.ts';
import { lasts, type Swing, swingAt, swingFrom } from './forms/swing.ts';

/** The same swing by small steps, which knows nothing of the exact way. */
function stepped(root: number, angle: number, speed: number, t: number): readonly [number, number] {
  const n = Math.ceil(t * root * 400);
  const h = t / n;
  const pull = (a: number): number => -root * root * Math.sin(a);
  let [a, v] = [angle, speed];
  for (let i = 0; i < n; i++) {
    const [k1, l1] = [v, pull(a)];
    const [k2, l2] = [v + (h / 2) * l1, pull(a + (h / 2) * k1)];
    const [k3, l3] = [v + (h / 2) * l2, pull(a + (h / 2) * k2)];
    const [k4, l4] = [v + h * l3, pull(a + h * k3)];
    a += (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
    v += (h / 6) * (l1 + 2 * l2 + 2 * l3 + l4);
  }
  return [a, v];
}
const turned = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

describe('a pendulum without friction', () => {
  const root = Math.sqrt(9.81);
  const begun: readonly (readonly [string, number, number])[] = [
    ['a small swing', 0.1, 0],
    ['a wide one', 2.6, 0],
    ['one that is thrown the other way', 1.2, -2.5],
    ['one that goes over the top', 0.4, 8],
    ['one that goes over the top backwards', -0.9, -9.5],
  ];
  it.each(begun)('is where small steps would bring it: %s', (_, angle, speed) => {
    const swing = swingFrom(root, angle, speed, 0);
    for (const t of [0, 0.31, 1.7, 5.2]) {
      const [a, v] = swingAt(swing, t);
      const [b, w] = t ? stepped(root, angle, speed, t) : [angle, speed];
      expect(turned(a - b)).toBeCloseTo(0, 5);
      expect(v).toBeCloseTo(w, 4);
    }
  });
  it('takes as long as is known for some heights', () => {
    // against the time of the smallest swing: 1.18034 for a quarter turn, as in any table of the quarter period
    const share = (degrees: number): number =>
      lasts(swingFrom(root, (degrees * Math.PI) / 180, 0, 0)) / ((2 * Math.PI) / root);
    expect(share(0.5)).toBeCloseTo(1, 4);
    expect(share(90)).toBeCloseTo(1.18034, 5);
    expect(share(30)).toBeCloseTo(1.01741, 5);
  });
  it('comes back to the same place after that long, and runs backwards as well', () => {
    const swing: Swing = swingFrom(root, 2, 1.5, 4);
    const [a, v] = swingAt(swing, 4);
    expect([a, v].map((x) => Number(x.toFixed(6)))).toEqual([2, 1.5]);
    for (const n of [-3, 1, 50]) expect(swingAt(swing, 4 + n * lasts(swing))[0]).toBeCloseTo(2, 5);
  });
});

describe('a planet on its way round a star', () => {
  it('takes as long as Kepler says', () => {
    expect(round({ out: 0, across: 1, mass: 1 })).toBe(1);
    expect(round({ out: 0.3, across: 5.2038, mass: 1 })).toBeCloseTo(11.87, 2);
    expect(round({ out: 0, across: 1, mass: 4 })).toBe(0.5);
  });
  it.each([0, 0.4, 0.9])('sweeps over the same area in the same time, %s from a circle', (out) => {
    const area = (from: number, to: number): number => {
      let sum = 0;
      const steps = 4000;
      let [x, y] = where(out, from);
      for (let i = 1; i <= steps; i++) {
        const [u, v] = where(out, from + ((to - from) * i) / steps);
        sum += ((x - out) * v - (u - out) * y) / 2;
        [x, y] = [u, v];
      }
      return sum;
    };
    const all = Math.PI * Math.sqrt(1 - out * out);
    for (const from of [0, 0.21, 0.5, 0.93]) expect(area(from, from + 1 / 12) / all).toBeCloseTo(1 / 12, 5);
  });
  it('goes as fast as its path says', () => {
    // the Earth goes 29.78 kilometres in a second
    expect(quick({ out: 0, across: 1, mass: 1 }, 1)).toBeCloseTo(29.78, 1);
    const n = { out: 0.4, across: 1, mass: 1 };
    const [near, h] = [where(0.4, 0), 1e-6];
    const next = where(0.4, h);
    const step = Math.hypot(next[0] - near[0], next[1] - near[1]) / h;
    expect(quick(n, 1 - 0.4) / quick({ ...n, out: 0 }, 1)).toBeCloseTo(step / (2 * Math.PI), 4);
  });
});
