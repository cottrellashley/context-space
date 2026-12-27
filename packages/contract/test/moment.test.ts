import { describe, expect, it } from 'vitest';
import {
  BANG,
  between,
  DAY,
  dateOf,
  daysOf,
  later,
  type Moment,
  moment,
  momentAt,
  OPEN,
  onDate,
  order,
  secondsBetween,
  secondsLater,
  sinceBang,
  span,
  stretchOf,
  yearOf,
  years,
} from '../src/index.ts';

const date = (m: Moment): readonly [number, number, number] => {
  const { year, month, day } = dateOf(m);
  return [year, month, day];
};

describe('a moment', () => {
  it('is read from the ways people write it', () => {
    expect(moment(1754)).toEqual(onDate(1754));
    expect(moment('1754')).toEqual(onDate(1754));
    expect(moment('AD 100')).toEqual(onDate(100));
    expect(moment('100 CE')).toEqual(onDate(100));
    expect(moment('44 BC')).toEqual(onDate(-43));
    expect(moment('3,400 BC')).toEqual(onDate(-3399));
    expect(yearOf(moment('4568 Ma'))).toBe(2000 - 4568e6);
    expect(yearOf(moment('12 ka'))).toBe(-10_000);
    expect(moment('1754-07-10')).toEqual(onDate(1754, 7, 10));
    expect(moment('1969-07-20 20:17:40')).toEqual({ day: onDate(1969, 7, 20).day, second: 73_060 });
    expect(sinceBang(moment('Bang + 380 kyr'))).toBeCloseTo(380_000, 6);
    expect(moment({ bang: 380_000 })).toEqual(moment('Bang + 380 kyr'));
    // so long after or before anything else that can be written
    expect(secondsBetween(moment('4519 Ma'), moment('4519 Ma + 16 hours'))).toBe(57_600);
    expect(secondsBetween(moment('1969-07-20'), moment('1969-07-20 - 2 days'))).toBe(-172_800);
    expect(moment(onDate(1754))).toEqual(onDate(1754));
  });

  it('refuses what it does not understand, and says how to write it', () => {
    expect(() => moment('long ago')).toThrow(/4568 Ma/);
    expect(() => moment('1754-13-01')).toThrow();
    expect(() => moment('1900-02-29')).toThrow();
    expect(() => moment('1754-07 Julian')).toThrow();
    expect(() => years('fast')).toThrow(/12 days/);
  });

  it('counts the last year, month and day in full', () => {
    expect(span('1861', '1865')).toEqual([onDate(1861), onDate(1866)]);
    expect(span(1861, 1865)).toEqual(span('1861', '1865'));
    expect(stretchOf('1754-12')).toEqual([onDate(1754, 12), onDate(1755)]);
    const [from, to] = stretchOf('1900-02-28');
    expect(secondsBetween(from, to)).toBe(DAY);
    expect(date(to)).toEqual([1900, 3, 1]);
    expect(span(null, null)).toEqual([BANG, OPEN]);
  });

  it('leaves no gap and no overlap where one thing ends and the next begins', () => {
    for (const [a, b] of [
      ['1865', '1866'],
      ['1754-02', '1754-03'],
      ['1999-12-31', '2000-01-01'],
      ['0001-12-31', '0002-01-01'],
      ['1582-10-04 Julian', '1582-10-15'],
    ] as const) {
      expect(stretchOf(a)[1]).toEqual(stretchOf(b)[0]);
    }
  });

  it('gives a date back as it was put in, at any age', () => {
    for (const [y, m, d, h] of [
      [1754, 7, 10, 0],
      [2000, 2, 29, 12],
      [2000, 1, 1, 0],
      [-43, 3, 15, 6],
      [1900, 12, 31, 23],
      [1, 1, 1, 0],
      [0, 2, 29, 0],
      [1969, 7, 20, 20.25],
      [-3_899_998_000, 6, 30, 1.5],
      [-13_786_998_000, 1, 1, 0],
    ] as const) {
      const back = dateOf(onDate(y, m, d, h));
      expect([back.year, back.month, back.day, back.hours]).toEqual([y, m, d, h]);
    }
  });

  it('comes back from a decimal year', () => {
    for (const text of ['1754-07-10', '2024-12-31', '-0043-03-15', '0001-01-01', '1969-07-20 20:17:40']) {
      expect(moment(yearOf(moment(text)))).toEqual(moment(text));
    }
    expect(date(moment(1754.5))).toEqual([1754, 7, 2]);
  });

  it('counts days evenly', () => {
    expect(daysOf(onDate(2000, 1, 1, 12))).toBe(0);
    expect(daysOf(onDate(2026, 12, 27, 12))).toBe(9857);
    // Julian day 2,369,916 at noon on 4 July 1776
    expect(daysOf(onDate(1776, 7, 4, 12))).toBe(2_369_916 - 2_451_545);
    expect(onDate(-43, 3, 13).day - onDate(-43, 3, 12).day).toBe(1);
  });

  it('knows the older calendar', () => {
    // The Ides of March of 44 BC, and the day on which Rome changed the calendar
    expect(date(moment('-0043-03-15 Julian'))).toEqual([-43, 3, 13]);
    expect(date(moment('1582-10-05 Julian'))).toEqual([1582, 10, 15]);
    expect(date(moment('1732-02-11 (Julian)'))).toEqual([1732, 2, 22]);
    expect(date(moment('1500-02-29 Julian'))).toEqual([1500, 3, 10]);
    expect(() => moment('1501-02-29 Julian')).toThrow();
  });
});

describe('going from one moment to another', () => {
  it('counts seconds as well at the birth of the Earth as today', () => {
    for (const text of ['1908', '66 Ma', '3900 Ma', '4568 Ma']) {
      const start = moment(text);
      let m = start;
      const seen = new Set<string>();
      for (let i = 0; i < 600; i++) {
        m = secondsLater(m, 0.1);
        seen.add(`${m.day}/${m.second}`);
      }
      expect(secondsBetween(start, m)).toBeCloseTo(60, 9);
      expect(seen.size).toBe(600);
    }
  });

  it('goes back exactly the way it came', () => {
    const start = moment('3900 Ma');
    expect(secondsLater(secondsLater(start, 7.25 * DAY), -7.25 * DAY)).toEqual(start);
    expect(later(later(moment('1789-07-14'), 100), -100)).toEqual(moment('1789-07-14'));
    expect(momentAt(5, -1e-20)).toEqual({ day: 5, second: 0 });
    expect(momentAt(5, -1)).toEqual({ day: 4, second: DAY - 1 });
  });

  it('tells the first moments apart', () => {
    const inflation = moment('Bang + 1e-36 s');
    const nuclei = moment('Bang + 3 min');
    expect(inflation.second).toBeCloseTo(1e-36, 45);
    expect(secondsBetween(inflation, nuclei)).toBeCloseTo(180, 9);
    expect(order(BANG, inflation)).toBeLessThan(0);
    expect(order(inflation, moment('Bang + 2e-36 s'))).toBeLessThan(0);
  });

  it('puts moments in order, open ends last', () => {
    const all = [OPEN, moment('1754'), BANG, moment('66 Ma'), moment('1754-01-02'), OPEN];
    expect([...all].sort(order)).toEqual([
      BANG,
      moment('66 Ma'),
      moment('1754'),
      moment('1754-01-02'),
      OPEN,
      OPEN,
    ]);
    expect(between(moment('1754'), OPEN)).toBe(Number.POSITIVE_INFINITY);
    expect(between(OPEN, OPEN)).toBe(0);
  });
});
