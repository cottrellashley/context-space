import { moment, onDate, stretchOf } from '@hkp/contract';
import { describe, expect, it } from 'vitest';
import { fill, plainName, sum } from '../sums.ts';

const columns = new Set(['year', 'rep', 'dem', 'county', 'name', 'list', 'none', 'lon']);
const row = { year: 1912, rep: 30, dem: 50, county: '01001', name: 'ST. MARY’S', list: 'Ireland; France' };
const words = { now: { '12025': '12086' }, old: { '01001': 'Autauga' } };
const work = (text: string) => sum(text, columns, words)(row);
const say = (text: string) => fill(text, columns, words)(row);

describe('sums in a recipe', () => {
  it('keep the usual order', () => {
    expect(work('2 + 3 * 4')).toBe(14);
    expect(work('(2 + 3) * 4 - -1')).toBe(21);
    expect(work('rep / (rep + dem)')).toBe(0.375);
  });
  it('compare, and join what they compare', () => {
    expect(work('rep < dem and year >= 1900')).toBe(1);
    expect(work("not (county = '01001') or year = 1913")).toBe(0);
    expect(work('county in old')).toBe(1);
    expect(work('county in now')).toBe(0);
  });
  it('choose', () => expect(work("if(year > 1900, 'late', 'early')")).toBe('late'));
  it('know what they do not know', () => expect(work('none * 2')).toBeNaN());
  it('make a moment out of the parts of a date', () => {
    expect(work('date(year, 7, 1)')).toBeCloseTo(1912 + 182 / 366, 9);
    // a whole number would stand for the whole year
    expect(stretchOf(work('date(year)') as number)).toEqual([onDate(1912), onDate(1912)]);
    // and what is read back is the same to the second
    expect(moment(work('date(year, 4, 15, 2, 20)') as number)).toEqual({
      ...onDate(1912, 4, 15),
      second: 8400,
    });
  });
  it('say what is wrong', () => {
    expect(() => work('reps + 1')).toThrow('There is no column "reps"');
    expect(() => work('(rep + 1')).toThrow('bracket');
    expect(() => work('rep +')).toThrow('Something is missing');
    expect(() => work('rep ; dem')).toThrow('Cannot read');
    expect(() => work('constructor(1)')).toThrow();
  });
});

describe('words with columns in them', () => {
  it('keep a number that stands alone', () => expect(say('{year}')).toBe(1912));
  it('change on the way', () => {
    expect(say('{name|title}, {year}')).toBe('St. Mary’s, 1912');
    expect(say('{county|old}')).toBe('Autauga');
    expect(say('{list|before:;|name}')).toBe('ireland');
    expect(say('{county|first:2}-{county|last:3}')).toBe('01-001');
  });
  it('keep what a list does not know only if they are told to', () => {
    expect(say('{county|now}')).toBeUndefined();
    expect(say('{county|now?}')).toBe('01001');
  });
  it('say nothing if a part is missing', () => expect(say('{name} at {none}')).toBeUndefined());
  it('say what is wrong', () => {
    expect(() => say('{nam}')).toThrow('There is no column "nam"');
    expect(() => say('{name|shout}')).toThrow('Nothing is known of "shout"');
  });
});

it('makes plain names', () => {
  expect(plainName("Forlì, Côte d'Ivoire")).toBe('forli-cote-divoire');
});
