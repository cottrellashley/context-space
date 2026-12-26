import { type AnyFacts, facts, guess, type Life } from '@hkp/engine';
import { describe, expect, it } from 'vitest';
import { sayAge } from '../src/ages.ts';
import { lifeLine, marksOf, within } from '../src/asset/life-line.ts';

const source = guess('Made up for this test.');
const thing = (life: Life | 'always', states: readonly number[] = [], stops?: readonly number[]): AnyFacts =>
  facts({
    id: 'thing',
    name: 'a thing',
    say: 'It is there for a while.',
    realm: 'matter',
    place: { size: 1, complexity: 0.5, life, source },
    values: {},
    ...(stops ? { stops } : {}),
    ...(states.length > 0
      ? { changes: { time: states.map((at, i) => ({ at, id: `s${i}`, say: 'It is so.', set: {}, source })) } }
      : {}),
  });

describe('the time of one thing', () => {
  it('gives each of its states as much room as any other', () => {
    const tempo = lifeLine(thing({ from: 4.5e9 }, [0, 2e4, 1.5e8, 4.5e9]));
    expect([0, 2e4, 1.5e8, 4.5e9].map((at) => Math.round(tempo.stepAt(at)))).toEqual([0, 1, 2, 3]);
  });

  it('goes on until today, or until its end, also where nothing is marked', () => {
    const moon = thing({ from: 4.5e9 }, [1.1e8, 3.9e9], [5e7, 1.1e8, 3.9e9, 4.4e9]);
    expect(lifeLine(moon)).toMatchObject({ first: 0, last: 4.5e9 });
    expect(marksOf(moon, lifeLine(moon)).map((mark) => mark.at)).toEqual([0, 1.1e8, 3.9e9]);
    const mammoth = thing({ from: 7e5, to: 4e3 }, [1e5, 5e5]);
    expect(lifeLine(mammoth).first).toBeLessThan(4e3);
    expect(marksOf(mammoth, lifeLine(mammoth)).map((mark) => mark.at)).toEqual([4e3, 1e5, 5e5]);
  });

  it('runs evenly from a little before it began until today, if nothing is marked in it', () => {
    const phone = thing({ from: 20 });
    const tempo = lifeLine(phone);
    expect(tempo.first).toBe(0);
    expect(tempo.last).toBeGreaterThan(20);
    expect(tempo.last).toBeLessThan(22);
    expect(tempo.stepAt(10) / tempo.stepAt(tempo.last)).toBeCloseTo(10 / tempo.last, 1);
    expect(marksOf(phone, tempo).map((mark) => mark.at)).toEqual([0, 20]);
  });

  it('begins at a moment when it was there', () => {
    const dinosaur = thing({ from: 1.63e8, to: 1.45e8 });
    expect(within(dinosaur, 0)).toBeGreaterThan(1.45e8);
    expect(within(dinosaur, 0)).toBeLessThan(1.63e8);
    expect(within(dinosaur, 1.6e8)).toBe(1.6e8);
    // and so far into its life that it has all come
    expect(within(thing({ from: 20, rise: 2 }), 4e9)).toBe(18);
    expect(within(thing('always'), 4e9)).toBe(4e9);
  });
});

describe('an age in words', () => {
  it('is the mark that has just been passed, or the time after it', () => {
    const said: [number, string][] = [
      [0, ''],
      [300, 'after the first cities'],
      [1.5e8, 'the dinosaurs'],
      [2e7, 'after the dinosaurs'],
      [4e9, 'the young Earth'],
      [13.8e9, 'the Big Bang'],
    ];
    for (const [ago, words] of said) expect(sayAge(ago), String(ago)).toBe(words);
  });
});
