import { describe, expect, it } from 'vitest';
import { BEATS, beatOf, turning } from '../src/beat.ts';
import { DAYS, type Moment, SECONDS, yearFrom } from '../src/moment.ts';

const REAL = 1 / SECONDS;
const apart = (a: number, b: number, round: number): number => {
  const d = Math.abs(a - b) % round;
  return Math.min(d, round - d);
};

describe('the beat', () => {
  it('counts the seconds of the date in real time', () => {
    const a = beatOf(yearFrom(1969, 7, 20, 20.3), REAL);
    const b = beatOf(yearFrom(1969, 7, 20, 20.3) + 10 * REAL, REAL);
    expect(a.stands).toBe(1);
    expect(a.mix).toBe(0);
    // the year 1969 had 365 days, a little less than the usual year
    expect(apart(b.beat, a.beat, BEATS)).toBeCloseTo(10, 1);
  });

  it('goes by at a speed that can be watched, at any pace', () => {
    for (let e = -40; e <= 10; e += 0.37) {
      const pace = 10 ** e;
      const { stands } = beatOf(1900, pace);
      const speed = (pace * SECONDS) / stands;
      expect(speed).toBeGreaterThan(0.7);
      expect(speed).toBeLessThan(1.42);
    }
  });

  it('has come over to the next doubling before it starts', () => {
    const before = beatOf(1900, Math.SQRT2 * REAL * (1 - 1e-9));
    const after = beatOf(1900, Math.SQRT2 * REAL * (1 + 1e-9));
    expect(before.mix).toBeCloseTo(1, 6);
    expect(after.mix).toBe(0);
    expect(after.stands).toBe(2 * before.stands);
    expect(apart(before.next, after.beat, BEATS)).toBeLessThan(1e-6);
  });

  it('is told apart long ago with the help of the fine seconds', () => {
    const a = beatOf(-4.56e9, REAL, 0);
    const b = beatOf(-4.56e9, REAL, 2.5);
    expect(apart(b.beat, a.beat, BEATS)).toBeCloseTo(2.5, 6);
  });

  it('goes on evenly where the count from the Bang ends', () => {
    const pace = 1e4;
    const step = pace / 60;
    let last = beatOf({ bang: 1e6 - step }, pace);
    const now: Moment = 2000 - 13_787_000_000 + 1e6;
    const next = beatOf(now, pace);
    expect(apart(next.beat, last.beat, BEATS)).toBeCloseTo((step * SECONDS) / next.stands, 3);
    last = next;
  });
});

describe('something that turns', () => {
  it('is where it truly is while that can be seen', () => {
    const t = turning({ when: 2000.25, pace: 0.05 }, 1);
    expect(t.stands).toBe(1);
    expect(t.round).toBeCloseTo((91 - 0.5) / DAYS, 2);
  });

  it('never goes round quicker than about once in six seconds', () => {
    for (let e = -3; e < 9; e += 0.31) {
      const pace = 10 ** e;
      const { stands } = turning({ when: 1900, pace }, 0.24);
      expect((0.24 * stands) / pace).toBeGreaterThan(5.6);
    }
  });

  it('keeps the quick quicker than the slow', () => {
    const now = { when: -4.5e9, pace: 1e6 };
    expect(turning(now, 11.86, 0.24).stands).toBe(turning(now, 0.24).stands);
  });

  it('looks the same from both sides, and the same again', () => {
    const now = { when: -65_999_123.25, pace: 5e4 };
    expect(turning(now, 29.4)).toEqual(turning({ ...now }, 29.4));
  });

  it('turns the other way for less than nothing', () => {
    const a = turning({ when: 2000.5, pace: 0.01 }, -1).round;
    const b = turning({ when: 2000.6, pace: 0.01 }, -1).round;
    expect(b).toBeLessThan(a);
  });
});
