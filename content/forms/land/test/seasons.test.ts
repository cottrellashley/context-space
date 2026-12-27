import { describe, expect, it } from 'vitest';
import { seasonOf } from '../seasons.ts';

const on = (year: number, month: number) => {
  const t = year + (month - 0.5) / 12;
  return seasonOf(t, t + 1 / 52);
};
/** Whether more green comes back than red. */
const green = ([r, g]: readonly number[]) => g! > r! * 1.1;

describe('the seasons', () => {
  it('are green in March and dry in July', () => {
    expect(green(on(-399, 3).herbs)).toBe(true);
    expect(green(on(-399, 7).herbs)).toBe(false);
  });
  it('have corn that covers the ground in April, and hardly any in October', () => {
    expect(on(-399, 4).corn[3]).toBeGreaterThan(0.9);
    expect(on(-399, 10).corn[3]).toBeLessThan(0.45);
  });
  it('let each plot rest every other year, also long before the year 1', () => {
    for (const year of [-3000, -400, 0, 1833]) {
      const [a, b] = [on(year, 5).odd, on(year + 1, 5).odd];
      expect(Math.abs(a - b)).toBeCloseTo(1);
    }
  });
  it('go on from December to January without a jump', () => {
    const [a, b] = [seasonOf(99.9998, 99.9999), seasonOf(100.0001, 100.0002)];
    for (const k of [0, 1, 2, 3]) expect(Math.abs(a.corn[k]! - b.corn[k]!)).toBeLessThan(0.01);
  });
  it('are their mean when the years fly by', () => {
    const [a, b] = [seasonOf(100, 104), seasonOf(300, 304)];
    expect(a.odd).toBeCloseTo(0.5, 1);
    for (const k of [0, 1, 2, 3]) expect(a.herbs[k]).toBeCloseTo(b.herbs[k]!, 2);
  });
});
