import { describe, expect, it } from 'vitest';
import {
  BANG,
  between,
  dateOf,
  daysOf,
  later,
  moment,
  SECONDS,
  sinceBang,
  span,
  stretchOf,
  told,
  yearFrom,
  yearOf,
  years,
} from '../src/index.ts';

describe('a moment', () => {
  it('is read from the ways people write it', () => {
    expect(moment('1754')).toBe(1754);
    expect(moment('AD 100')).toBe(100);
    expect(moment('100 CE')).toBe(100);
    expect(moment('44 BC')).toBe(-43);
    expect(moment('3,400 BC')).toBe(-3399);
    expect(moment('4568 Ma')).toBe(2000 - 4568e6);
    expect(moment('12 ka')).toBe(-10_000);
    expect(moment('1754-07-10')).toBeCloseTo(1754 + 190 / 365, 9);
    expect(sinceBang(moment('Bang + 380 kyr'))).toBeCloseTo(380_000, 6);
  });

  it('refuses what it does not understand, and says how to write it', () => {
    expect(() => moment('long ago')).toThrow(/4568 Ma/);
    expect(() => moment('1754-13-01')).toThrow();
    expect(() => years('fast')).toThrow(/12 days/);
  });

  it('counts the last year, month and day in full', () => {
    expect(span('1861', '1865')).toEqual([1861, 1866]);
    expect(stretchOf('1754-12')).toEqual([yearFrom(1754, 12), 1755]);
    const [from, to] = stretchOf('1900-02-28') as [number, number];
    expect((to - from) * 365).toBeCloseTo(1, 6);
    expect(span(null, null)).toEqual([{ bang: 0 }, Number.POSITIVE_INFINITY]);
  });

  it('gives a date back as it was put in', () => {
    for (const [y, m, d, h] of [
      [1754, 7, 10, 0],
      [2000, 2, 29, 12],
      [-43, 3, 15, 6],
      [1900, 12, 31, 23],
      [1, 1, 1, 0],
      [1969, 7, 20, 20.3],
    ] as const) {
      const back = dateOf(yearFrom(y, m, d, h));
      expect([back.year, back.month, back.day]).toEqual([y, m, d]);
      expect(back.hours).toBeCloseTo(h, 3);
    }
  });

  it('counts days evenly', () => {
    expect(daysOf(yearFrom(2000, 1, 1, 12))).toBeCloseTo(0, 6);
    expect(daysOf(yearFrom(2026, 12, 27, 12))).toBeCloseTo(9857, 6);
    // Julian day 2,369,916 at noon on 4 July 1776
    expect(daysOf(yearFrom(1776, 7, 4, 12))).toBeCloseTo(2_369_916 - 2_451_545, 6);
    expect(daysOf(yearFrom(-43, 3, 13, 12)) - daysOf(yearFrom(-43, 3, 12, 12))).toBeCloseTo(1, 6);
  });

  it('tells the first moments apart', () => {
    const inflation = moment('Bang + 1e-36 s');
    const nuclei = moment('Bang + 3 min');
    expect(yearOf(inflation)).toBe(yearOf(moment('Bang + 1 s')));
    expect(between(inflation, nuclei) * SECONDS).toBeCloseTo(180, 6);
    expect(sinceBang(inflation) * SECONDS).toBeCloseTo(1e-36, 45);
  });

  it('goes from one end of the line to the other without a step', () => {
    let m = moment('Bang + 1 s');
    for (let i = 0; i < 60; i++) m = told(later(m, sinceBang(m)));
    expect(typeof m).toBe('number');
    expect(yearOf(m)).toBeGreaterThan(BANG);
    expect(between({ bang: 5e5 }, 2000)).toBeCloseTo(13_787_000_000 - 5e5, 0);
  });
});
