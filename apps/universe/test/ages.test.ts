import { describe, expect, it } from 'vitest';
import { READY, turnOf, WAITS } from '../src/ground/ages.ts';
import { HURRIED, HURRIES } from '../src/ground/light.ts';

/** Many moments on the way from one age to another. */
const way = Array.from({ length: 401 }, (_, i) => turnOf(i / 400));

describe('the way from one age to another at the same spot', () => {
  it('leaves everything of the old age and has everything of the new one', () => {
    expect(turnOf(0)).toEqual({ years: 0, stands: 1, comes: 0, over: 0, speed: HURRIES });
    const end = turnOf(1);
    expect([end.years, end.stands, end.comes, end.over]).toEqual([1, 0, 1, 1]);
    expect(end.speed).toBeCloseTo(HURRIES, 9);
  });
  it('never turns back', () => {
    for (const [i, now] of way.entries()) {
      const last = way[i - 1] ?? now;
      expect(now.years).toBeGreaterThanOrEqual(last.years);
      expect(now.over).toBeGreaterThanOrEqual(last.over);
      expect(now.comes).toBeGreaterThanOrEqual(last.comes);
      expect(now.stands).toBeLessThanOrEqual(last.stands);
    }
  });
  it('shows nothing new, and takes nothing old away, while it may still have to wait', () => {
    expect(WAITS).toBeLessThan(READY);
    const { stands, comes, over } = turnOf(READY);
    expect([stands, comes, over]).toEqual([1, 0, 0]);
  });
  it('has only the new ground there when things come up out of it, and nothing on the old one when that goes', () => {
    for (const { stands, comes, over } of way) {
      if (comes > 0.05) expect(over).toBeGreaterThan(0.99);
      if (over > 0.35) expect(stands).toBe(0);
    }
  });
  it('knows no hour of the day while one ground gives way to the other', () => {
    for (const { over, speed } of way) if (over > 0 && over < 1) expect(speed).toBeCloseTo(HURRIED, 9);
  });
});
