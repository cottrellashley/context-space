import { moment, type State, yearOf } from '@hkp/contract';
import { describe, expect, it } from 'vitest';
import { Budget } from '../src/draw/budget.ts';
import type { Still } from '../src/draw/drawn.ts';
import { STRAIGHT } from '../src/maths.ts';
import { Dates } from '../src/page/dates.ts';
import { Ground } from '../src/page/ground.ts';
import { Page } from '../src/page/page.ts';
import { spotsOf } from '../src/page/press.ts';

const page = new Page([6_378_137, 6_356_752], { turn: 0, lift: 45 });

/** A house that is built anew every ten years. */
const house = (when: ReturnType<typeof moment>): Still => {
  const from = Math.floor(yearOf(when) / 10) * 10;
  return {
    ...{ name: 'house', at: [20, 40, 0], reach: 10, key: String(from), holds: [from, from + 10] },
    ...{ state: {} as State, pose: () => ({ at: [0, 0, 0], axes: STRAIGHT, by: 1 }) },
    brush: { size: 16, draw: () => undefined, structs: undefined as never },
  };
};
const groundAt = (when: ReturnType<typeof moment>) => new Ground(page, when, [house(when)]);

describe('dates', () => {
  it('shows exactly the date that was asked for, once time stands still', () => {
    const dates = new Dates(groundAt);
    dates.at(moment(1800), 0, 0);
    for (let i = 1; i < 120; i++) {
      const { soon } = dates.at(moment(1955), 0, i / 60);
      // each drawing takes three pictures to make
      dates.told({ made: 1, missing: 0, soon: soon && i % 3 ? 1 : 0, rough: 0, differs: !!soon }, i / 60);
    }
    const { ground, next, soon } = dates.at(moment(1955), 0, 2);
    expect(ground.things[0]!.key).toBe('1950');
    expect([next, soon]).toEqual([undefined, undefined]);
    expect(dates.busy).toBe(false);
  });

  it('never cuts from one date to another, and never starts before all of the next is there', () => {
    const dates = new Dates(groundAt);
    let last = '1800';
    let [much, waits] = [0, 0];
    for (let i = 0; i < 600; i++) {
      const shown = dates.at(moment(1800 + i / 3), 20, i / 60);
      const key = shown.ground.things[0]!.key;
      // another date takes over only once it has run in all the way
      if (key !== last) expect(much).toBeGreaterThan(0.95);
      last = key;
      much = shown.next?.much ?? 0;
      waits = shown.soon ? waits + 1 : 0;
      dates.told({ made: 1, missing: 0, soon: waits < 8 ? 8 - waits : 0, rough: 0, differs: true }, i / 60);
    }
    // it keeps up with the time that goes by
    expect(Number(last)).toBeGreaterThan(1970);
  });

  it('does nothing while nothing changes', () => {
    const dates = new Dates(groundAt);
    dates.at(moment(1801), 0, 0);
    expect(dates.at(moment(1809), 0, 1).soon).toBeUndefined();
    expect(dates.at(moment(1811), 0, 2).soon).toBeDefined();
  });
});

describe('the ground', () => {
  it('knows what is seen on a plate, and gives each look one name', () => {
    const [a, b, c] = [1801, 1809, 1811].map((y) => groundAt(moment(y))) as [Ground, Ground, Ground];
    const [right, ahead] = page.on([20, 40]);
    const place = { level: 12, i: Math.floor(right * 2 ** 12), j: Math.floor(ahead * 2 ** 12) };
    expect(a.on(place).things).toHaveLength(1);
    expect(a.on(place).key).toBe(b.on(place).key);
    expect(a.on(place).key).not.toBe(c.on(place).key);
    expect(a.on({ ...place, i: place.i + 3 }).key).toBe('');
  });
});

describe('the spots in a dot', () => {
  it('lie round its middle, and end there', () => {
    for (const times of [1, 2, 4, 8, 16]) {
      const spots = spotsOf(times);
      expect(spots).toHaveLength(times);
      expect(spots.at(-1)).toEqual([0, 0]);
      expect(spots.every(([x, y]) => Math.hypot(x, y) <= 0.5)).toBe(true);
    }
  });
});

describe('the budget', () => {
  it('finds out how much there is time for', () => {
    // a chip that takes 1 ms for the picture and 0.5 ms each time that something is laid down
    const budget = new Budget(6);
    let worst = 0;
    for (let i = 0; i < 100; i++) {
      const { most } = budget.pace;
      const ms = 1 + 0.5 * most;
      if (i > 20) worst = Math.max(worst, ms);
      budget.took(ms, most);
    }
    expect(budget.pace.most).toBeGreaterThanOrEqual(6);
    expect(worst).toBeLessThanOrEqual(6.5);
  });
});
