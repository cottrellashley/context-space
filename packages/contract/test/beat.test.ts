import { describe, expect, it } from 'vitest';
import { BEATS, beatOf, later, moment, SECONDS, secondsLater, swept } from '../src/index.ts';

const REAL = 1 / SECONDS;
const apart = (a: number, b: number, round: number): number => {
  const d = Math.abs(a - b) % round;
  return Math.min(d, round - d);
};

describe('the beat', () => {
  it('counts the seconds of the date in real time, at any age', () => {
    for (const text of ['1969-07-20 20:17:40', '3900 Ma', 'Bang + 3 min']) {
      const a = beatOf(moment(text), REAL);
      const b = beatOf(secondsLater(moment(text), 10), REAL);
      expect(a.stands).toBe(1);
      expect(a.mix).toBe(0);
      expect(apart(b.beat, a.beat, BEATS)).toBeCloseTo(10, 9);
    }
  });

  it('goes by at a speed that can be watched, however fast time runs', () => {
    for (let e = -7.4; e <= 10; e += 0.37) {
      const pace = 10 ** e;
      const { stands } = beatOf(moment(1900), pace);
      const speed = (pace * SECONDS) / stands;
      expect(speed).toBeGreaterThan(0.7);
      expect(speed).toBeLessThan(1.42);
    }
  });

  it('looks the same while time is held still, whatever went before', () => {
    const when = moment('1905-06-30');
    expect(beatOf(when, 0)).toEqual(beatOf(when, 1e-12));
    expect(beatOf(when, 0).stands).toBe(1);
    const year = beatOf(when, 0, SECONDS);
    expect(year.stands).toBe(SECONDS);
    expect(year.mix).toBe(0);
    expect(beatOf(when, 0.5, SECONDS)).toEqual(year);
  });

  it('has come over to the next doubling before it starts', () => {
    const before = beatOf(moment(1900), Math.SQRT2 * REAL * (1 - 1e-9));
    const after = beatOf(moment(1900), Math.SQRT2 * REAL * (1 + 1e-9));
    expect(before.mix).toBeCloseTo(1, 6);
    expect(after.mix).toBe(0);
    expect(after.stands).toBe(2 * before.stands);
    expect(apart(before.next, after.beat, BEATS)).toBeLessThan(1e-6);
  });

  it('goes on evenly past midnight', () => {
    const night = moment('1999-12-31 23:59:59');
    const a = beatOf(night, REAL);
    const b = beatOf(secondsLater(night, 2), REAL);
    expect(apart(b.beat, a.beat, BEATS)).toBeCloseTo(2, 9);
  });
});

describe('something that goes round', () => {
  const at = (text: string | number, shutter = 0) => ({ when: moment(text), shutter });

  it('is at the same angle on a date at any pace', () => {
    const held = swept(at(1905.5), 4332.59);
    expect(held.arc).toBe(0);
    for (const shutter of [1e-6, 1, 1e6]) expect(swept(at(1905.5, shutter), 4332.59).round).toBe(held.round);
  });

  it('goes on evenly, and the other way for less than nothing', () => {
    const [a, b] = [at('3900 Ma'), { when: secondsLater(moment('3900 Ma'), 21_600), shutter: 0 }];
    expect(swept(b, 1).round - swept(a, 1).round).toBeCloseTo(0.25, 9);
    expect(swept(a, -1).round - swept(b, -1).round).toBeCloseTo(0.25, 9);
    expect(swept({ when: moment('2000-01-01 12:00'), shutter: 0 }, 365.25, 0.3).round).toBeCloseTo(0.3, 12);
  });

  it('says how much of a round one picture covers', () => {
    // a hundred years a second, sixty pictures a second
    expect(swept(at(1905.5, 100 / 60), 365.2425).arc).toBeCloseTo(100 / 60, 9);
  });

  it('looks the same from both sides', () => {
    const when = moment('66 Ma');
    const back = later(later(when, 250), -250);
    expect(swept({ when: back, shutter: 0 }, 10_759.2)).toEqual(swept({ when, shutter: 0 }, 10_759.2));
  });
});
