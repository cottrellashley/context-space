import { describe, expect, it } from 'vitest';
import { FRAME, grownAt, HEIGHTS, NEAR, placesAt, SKY } from './ground.ts';
import { agoAt, deepOf, SHEETS, TYPES } from './types.ts';

describe('the rule of time', () => {
  it('goes from a date to a place on it and back', () => {
    for (const ago of [0, 1, 90, 250, 5000, 2e6, 6.6e7, 4e9, 1.3e10, 1.3787e10])
      expect(Math.abs(agoAt(deepOf(ago)) - ago)).toBeLessThan(1 + ago * 1e-6);
  });
  it('has each mark at its own place, and stops at both ends', () => {
    SHEETS.forEach((s, i) => {
      expect(deepOf(s.ago)).toBeCloseTo(i, 6);
    });
    expect(deepOf(-50)).toBe(0);
    expect(agoAt(99)).toBeCloseTo(SHEETS.at(-1)!.ago, 0);
  });
});
describe('the mountain', () => {
  it('has a summit near our own size and is low at both ends', () => {
    expect(Math.max(...HEIGHTS)).toBeCloseTo(5, 5);
    expect(HEIGHTS[0]).toBe(1);
    expect(HEIGHTS.at(-1)).toBe(1);
  });
  it('grows with time, and is there for each type when the first of them is', () => {
    let last = 0;
    for (let d = 10; d >= 0; d -= 0.05) {
      const h = grownAt(agoAt(d));
      expect(h).toBeGreaterThanOrEqual(last - 1e-9);
      last = h;
    }
    for (const t of TYPES.filter((x) => x.level < 5)) expect(grownAt(t.from * 0.8)).toBeGreaterThan(t.level);
  });
});
describe('going in', () => {
  it('fills the frame with the world that is gone into', () => {
    const near = (a: readonly number[], b: readonly number[]): void => {
      a.forEach((v, i) => {
        expect(v).toBeCloseTo(b[i]!, 6);
      });
    };
    near(placesAt(0).mind, SKY);
    near(placesAt(1).mind, FRAME);
    near(placesAt(2).maths, FRAME);
  });
  it('never lets mathematics out of the mind', () => {
    for (let d = 0; d <= 2; d += 0.05) {
      const { mind: m, maths: x } = placesAt(d);
      expect(x[0]).toBeGreaterThan(m[0]);
      expect(x[1]).toBeGreaterThan(m[1]);
      expect(x[0] + x[2]).toBeLessThan(m[0] + m[2]);
      expect(x[1] + x[3]).toBeLessThan(m[1] + m[3]);
    }
    expect(NEAR[0] + NEAR[2]).toBeLessThan(1);
  });
});
