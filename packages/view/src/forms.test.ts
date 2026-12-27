import { readFileSync } from 'node:fs';
import { GRAIN, type Mat, type Piece } from '@hkp/solid';
import { describe, expect, it } from 'vitest';
import { type Form, fit, isLife, plain, roundLength, sayDate, sayLength } from './form.ts';
import { faults, formOf, forms } from './forms/index.ts';
import { Turns } from './stage.ts';

const turn: Mat = [1, 0, 0, 0, 1, 0, 0, 0, 1];
/** Lets a thing live for a while, and hands over everything that it was drawn with. */
function lived(form: Form, over: Readonly<Record<string, number>>, begin: number, frames = 5): Piece[] {
  const numbers = fit(form, { ...plain(form), ...over });
  const living = form.begin(numbers);
  const out: Piece[] = [];
  let t = isLife(form.clock) ? form.clock.at(begin * form.clock.long) : begin * 1000;
  for (let i = 0; i < frames; i++) {
    const { clock } = form;
    const dt = !clock || isLife(clock) ? 0 : (living.pace?.() ?? clock.pace(numbers)) / 30;
    t += dt;
    const tall = living.tall?.() ?? form.tall?.(numbers, t) ?? 1;
    const told = { numbers, t, dt, sec: i / 30, went: 1 / 30, px: 200, tall, turn };
    out.push(...living.pieces(told));
    const words = living.words?.(told);
    if (words !== undefined) expect(words).toMatch(/^[A-Z].*\.$/);
  }
  return out;
}
/** Every number that says where it is and how large. */
const numbersOf = (p: Piece): number[] =>
  'grains' in p ? [...p.grains.subarray(0, p.count * GRAIN)] : [...(p.at ?? []), ...[p.size ?? 1].flat()];

describe('what can be set in a page', () => {
  it('has a name of its own for each', () => {
    const ids = forms.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z0-9-]*$/);
    expect(formOf('electron')).toBeDefined();
    expect(formOf('nothing')).toBeUndefined();
  });
  it('is named in the guide, with its numbers', () => {
    const guide = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
    const names = forms.flatMap((f) => [f.id, ...Object.keys(f.numbers)]);
    expect(names.filter((name) => !guide.includes(`\`${name}\``))).toEqual([]);
  });
  it.each(forms.map((f) => [f.id, f] as const))('is drawn at any time: %s', (_, form) => {
    for (const begin of [0, 0.33, 0.8, 1]) {
      const pieces = lived(form, {}, begin);
      expect(pieces.length).toBeGreaterThan(0);
      expect(pieces.flatMap(numbersOf).every(Number.isFinite)).toBe(true);
    }
  });
  const ends = forms.flatMap((f) =>
    Object.entries(f.numbers).flatMap(([key, m]) =>
      [m.from, m.to].map((v) => [`${f.id} ${key}=${v}`, f, key, v] as const),
    ),
  );
  it.each(ends)('is drawn with its numbers as far as they go: %s', (_, form, key, value) => {
    const pieces = lived(form, { n: 5, l: 4, [key]: value }, 0.5, 2);
    expect(pieces.flatMap(numbersOf).every(Number.isFinite)).toBe(true);
  });
  it('keeps every number within its limits', () => {
    const f = formOf('electron')!;
    expect(fit(f, { ...plain(f), n: 2, l: 4, m: -3 })).toMatchObject({ n: 2, l: 1, m: -1 });
    expect(fit(f, { ...plain(f), n: 99 }).n).toBe(5);
  });
  it('knows the date at a second and the second at a date', () => {
    for (const { clock } of forms) {
      if (!isLife(clock)) continue;
      for (const u of [0, 0.2, 0.5, 0.77, 1]) {
        const date = clock.at(u * clock.long);
        expect(Math.abs(clock.at(clock.of(date)) - date)).toBeLessThanOrEqual(1e-9 * Math.abs(date));
      }
      expect(clock.at(-5)).toBe(clock.at(0));
      expect(clock.at(clock.long + 5)).toBe(clock.at(clock.long));
    }
  });
});

describe('a life', () => {
  it('stays with today for a while, and then goes on', () => {
    const { clock } = formOf('sun')!;
    if (!isLife(clock)) throw new Error('the Sun has a life');
    const today = clock.of(0);
    expect([clock.at(today), clock.at(today + 3)]).toEqual([0, 0]);
    expect(clock.at(today + 5)).toBeLessThan(-1e8);
  });
});

describe('what is wrong with an asking', () => {
  it('is nothing, when all is well', () => {
    expect(faults('electron')).toEqual([]);
    expect(faults('electron', { n: '3', l: 2, hold: '1', scale: '1e-9' })).toEqual([]);
    expect(faults('sun', { ago: -5e9 })).toEqual([]);
  });
  it('is said in plain words', () => {
    expect(faults('elektron')[0]).toMatch(/^there is nothing called "elektron"\. There is electron, /);
    expect(faults('pendulum', { lenght: 2 })).toEqual([
      '"pendulum" has nothing called "lenght". It has length, swing, gravity, scale and hold',
    ]);
    expect(faults('pendulum', { length: 'long' })).toEqual([
      '"length" of "pendulum" is a number, and "long" is not',
    ]);
    expect(faults('pendulum', { length: 1000 })).toEqual([
      '"length" of "pendulum" goes from 0.1 to 100, and 1000 is not in that',
    ]);
    expect(faults('electron', { n: 1.5 })).toEqual([
      '"n" of "electron" goes in steps of 1, and 1.5 is not on one',
    ]);
    // a pendulum has no date, and a cell has no measure
    expect(faults('pendulum', { ago: 5 })).toHaveLength(1);
    expect(faults('cell', { scale: 5 })).toHaveLength(1);
  });
});

describe('how things are said', () => {
  it('says a date as one would', () => {
    expect(sayDate(0)).toBe('today');
    expect(sayDate(276)).toBe('1750');
    expect(sayDate(1526)).toBe('AD 500');
    expect(sayDate(2026)).toBe('1 BC');
    expect(sayDate(4.5e9)).toBe('4.5 billion years ago');
    expect(sayDate(-7.5e9)).toBe('in 7.5 billion years');
    // while time runs, the number has as many places as are worth telling apart
    expect(sayDate(4.5e9, 3e7)).toBe('4.50 billion years ago');
  });
  it('says a length as one would', () => {
    expect(sayLength(1)).toBe('1 metre');
    expect(sayLength(0.5)).toBe('50 centimetres');
    expect(sayLength(1e-6)).toBe('1 thousandth of a millimetre');
    expect(sayLength(1.4e9)).toBe('1.4 million kilometres');
    expect(roundLength(870)).toEqual([500, '500 metres']);
    expect(roundLength(2.3e9)).toEqual([2e9, '2 million kilometres']);
  });
});

describe('the small pictures', () => {
  it('give way when the page can not keep up, and come back when it can', () => {
    const turns = new Turns();
    for (let i = 0; i < 200; i++) turns.frame(1 / 60);
    expect(turns.every).toBe(1);
    for (let i = 0; i < 300; i++) turns.frame(1 / 25);
    expect(turns.every).toBe(4);
    for (let i = 0; i < 600; i++) turns.frame(1 / 60);
    expect(turns.every).toBe(1);
    // a page that was away for a while is not a slow one
    turns.frame(30);
    expect(turns.every).toBe(1);
  });
});
