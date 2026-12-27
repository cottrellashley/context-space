import { OPEN, onDate, stretchOf, years } from '@hkp/contract';
import { describe, expect, it } from 'vitest';
import { EVER, saySpan, sayWhen, sayYears, unwritten, written } from '../src/index.ts';

describe('dates in words', () => {
  it('are as long as what is meant', () => {
    expect(saySpan(...stretchOf('1912'))).toBe('1912');
    expect(saySpan(...stretchOf('1912-11'))).toBe('November 1912');
    expect(saySpan(...stretchOf('1912-11-05'))).toBe('5 November 1912');
    expect(saySpan(onDate(1876), onDate(1914))).toBe('1876 to 1913');
    expect(saySpan(EVER, onDate(1914))).toBe('until 1914');
    expect(saySpan(onDate(1914), OPEN)).toBe('since 1914');
    expect(saySpan(...stretchOf('44 BC'))).toBe('44 BC');
    expect(sayWhen(stretchOf('66 Ma')[0])).toBe('66 million years ago');
  });
  it('say how long before or after, down to the hour', () => {
    const long = ['3 years', '1 year', '150 days', '40 days', '1 day', '13 hours', '50 min'];
    expect(long.map((text) => sayYears(years(text)))).toEqual([
      '3 years',
      'a year',
      '5 months',
      '40 days',
      'a day',
      '13 hours',
      'an hour',
    ]);
  });
});

it('writes a moment as short as it can, and reads the same one back', () => {
  const noon = onDate(1912, 4, 15, 12);
  expect(written(onDate(2000, 1, 2))).toBe(1);
  expect(written(noon)).toEqual([noon.day, 43_200]);
  expect([written(EVER), written(OPEN)]).toEqual([null, null]);
  for (const m of [noon, onDate(-13_000_000_000), onDate(1912)]) expect(unwritten(written(m), 1)).toEqual(m);
  expect([unwritten(null, -1), unwritten(null, 1)]).toEqual([EVER, OPEN]);
});
