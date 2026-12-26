import { describe, expect, it } from 'vitest';
import type { Body } from '../src/index.ts';
import { choose, type Item, RESTLESS } from '../src/stage/choice.ts';
import { Costs } from '../src/stage/costs.ts';
import type { Print } from '../src/stage/print.ts';

/** A thing on the screen with a print of it, 100 pixels wide and tall. What is said of it here is all that is asked. */
const item = (
  path: string,
  {
    px = 100,
    strength = 1,
    hand = [0, 0],
    is = {},
    ...rest
  }: Partial<Omit<Item, 'print' | 'body'>> & {
    px?: number;
    strength?: number;
    /** What had been done to it when it was drawn, and what has been done to it now. */
    hand?: [number, number];
    is?: { isBare?: boolean; restless?: number; drawn?: boolean };
  } = {},
): Item => {
  const { isBare = false, restless = 0, drawn = true } = is;
  const body = { path, strength, frame: { px }, view: { px, hand: hand[1] } } as Body;
  const of = drawn ? { view: { hand: hand[0] } } : undefined;
  return {
    body,
    print: { path, isBare, restless, of } as unknown as Print,
    reach: { left: -px / 2, right: px / 2, top: -px / 2, bottom: px / 2 } as Item['reach'],
    isOld: restless > 0,
    extra: 1,
    ...rest,
  };
};
const ROOM = 1e6;
/** The paths of what is drawn straight. */
const straight = (items: Item[], budget = 4, room = ROOM): string[] =>
  [...choose(items, room, budget).straight].map((print) => (print as unknown as { path: string }).path);

const restless = { restless: RESTLESS };

describe('what is drawn straight on the page', () => {
  it('is what a print is of no use for, and nothing that stays as it is', () => {
    expect(straight([item('still'), item('light', { extra: 0 })])).toEqual(['light']);
  });

  it('is what has just come, until it is known whether it will stay as it is', () => {
    const come = item('come', { is: { isBare: true, drawn: false } });
    const stays = item('stays', { is: { isBare: true } });
    const changed = item('changed', { is: { isBare: true, restless: 1 } });
    expect(straight([come, stays, changed])).toEqual(['come', 'changed']);
    expect(choose([come], ROOM, 4).isOpen).toBe(true);
    expect(choose([stays], ROOM, 4).isOpen).toBe(false);
  });

  it('is all that will not stay as it is, if there is time for it', () => {
    const three = ['a', 'b', 'c'].map((path) => item(path, { is: restless }));
    expect(straight([...three, item('still')], 3)).toEqual(['a', 'b', 'c']);
    expect(choose(three, ROOM, 3).time).toBe(3);
  });

  it('is only the one that would be missed most, if there is not', () => {
    const three = [100, 300, 200].map((px) => item(`${px}`, { px, is: restless }));
    expect(straight(three, 2)).toEqual(['300']);
    expect(choose(three, ROOM, 2).time).toBe(1);
    // and what is in the hand would be missed more than what is larger
    expect(straight([...three, item('held', { hand: [0, 1], is: restless })], 2)).toEqual(['held']);
    // of one that has not been drawn often enough it is not known how long it takes
    const unknown = item('unknown', { extra: Number.POSITIVE_INFINITY, is: restless });
    expect(choose([unknown, item('b', { is: restless })], ROOM, 2).time).toBe(0);
  });

  it('is not chosen anew for a trifle', () => {
    const items = (isBare: boolean) =>
      ['a', 'b', 'c'].map((path) => item(path, { is: { ...restless, isBare } }));
    expect(straight(items(false), 2.5).length).toBe(1);
    expect(straight(items(true), 2.5).length).toBe(3);
  });

  it('is what gains the least by a print for its room, where there is no room for all', () => {
    const wide = item('wide', { px: 800, extra: 2 });
    const heavy = item('heavy', { px: 800, extra: 20 });
    const small = item('small', { px: 50, extra: 0.5 });
    expect(straight([wide, heavy, small], 4, 2e6)).toEqual([]);
    expect(straight([wide, heavy, small], 4, 1e6)).toEqual(['wide']);
    expect(straight([wide, heavy, small], 4, 1e4)).toEqual(['wide', 'heavy']);
  });

  it('is never what is only partly there, as long as there is room for its print', () => {
    const faint = item('faint', { strength: 0.5, extra: 0, is: restless });
    expect(straight([faint])).toEqual([]);
    expect(straight([faint, item('b', { px: 100 })], 4, 1.5e4)).toEqual(['b']);
  });
});

describe('how much longer a drawing takes than its print', () => {
  const body = { form: { draw() {} }, view: { px: 100 } } as unknown as Body;
  const after = (times: number[], whole?: number) => {
    const costs = new Costs();
    for (const ms of times) costs.drew(body, ms, whole === undefined ? undefined : ms * whole);
    return costs.extra(body, 0, false);
  };

  it('is not known until it has been drawn a few times', () => {
    expect(after([])).toBe(Number.POSITIVE_INFINITY);
    expect(after([1, 1, 1])).toBe(Number.POSITIVE_INFINITY);
    expect(after(Array(20).fill(1))).toBeCloseTo(2, 0);
  });

  it('is found on a clock that goes in whole milliseconds, and is not misled by one long time', () => {
    const coarse = Array.from({ length: 400 }, (_, i) => (i % 4 === 0 ? 1 : 0));
    expect(after(coarse)).toBeGreaterThan(0.2);
    expect(after(coarse)).toBeLessThan(0.8);
    const usual = after(Array(40).fill(0.2));
    expect(after([...Array(40).fill(0.2), 30])).toBeLessThan(usual * 1.2);
    // if it goes on like that it is believed
    expect(after([...Array(40).fill(0.2), ...Array(100).fill(3)])).toBeGreaterThan(5);
  });

  it('counts what the browser does after the script, as far as that is known', () => {
    expect(after(Array(20).fill(1), 5)).toBeCloseTo(5, 0);
    // a clock that says nothing does not make it endless
    expect(after(Array(20).fill(0), 5)).toBe(0);
  });

  it('is nothing for what is drawn in no time, and for a simple drawing that is large', () => {
    expect(after(Array(20).fill(0.02))).toBe(0);
    const costs = new Costs();
    for (let i = 0; i < 20; i++) costs.drew(body, 0.5);
    expect(costs.extra(body, 0.1, false)).toBeGreaterThan(0.5);
    expect(costs.extra(body, 1, false)).toBe(0);
  });
});
