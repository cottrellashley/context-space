import { describe, expect, it } from 'vitest';
import { agoAt, deepOf, SHEETS, TYPES } from './types.ts';

describe('the stack of sheets', () => {
  it('goes from a date to a depth and back', () => {
    for (const ago of [0, 1, 90, 250, 5000, 2e6, 6.6e7, 4e9, 1.3e10, 1.3787e10])
      expect(Math.abs(agoAt(deepOf(ago)) - ago)).toBeLessThan(1 + ago * 1e-6);
  });
  it('has each sheet at its own depth, and stops at both ends', () => {
    SHEETS.forEach((s, i) => {
      expect(deepOf(s.ago)).toBeCloseTo(i, 6);
    });
    expect(deepOf(-50)).toBe(0);
    expect(agoAt(99)).toBeCloseTo(SHEETS.at(-1)!.ago, 0);
  });
});
describe('the types', () => {
  it('come out of types that are there, and were there before them', () => {
    const by = new Map(TYPES.map((t) => [t.id, t]));
    for (const t of TYPES) for (const o of t.out) expect(by.get(o)!.from).toBeGreaterThanOrEqual(t.from);
  });
  it('stand apart from one another', () => {
    for (const at of ['wide', 'tall'] as const)
      for (const a of TYPES)
        for (const b of TYPES)
          if (a !== b) expect(Math.hypot(a[at][0] - b[at][0], a[at][1] - b[at][1])).toBeGreaterThan(0.1);
  });
});
