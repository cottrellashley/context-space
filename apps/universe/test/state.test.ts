import { describe, expect, it } from 'vitest';
import { fits, labels } from '../src/assets.ts';
import { type PlaceId, places } from '../src/places.ts';
import { telling } from '../src/tellings.ts';
import { NOW, records, universe } from '../src/universe.ts';

describe('where a name in space is found', () => {
  const moment = { at: 'mars', high: 7e6, ago: 10, states: true } as const;
  it('asks about what is held, how far off, when and the lens', () => {
    expect(fits({}, moment)).toBe(true);
    expect(fits({ with: ['earth'] }, moment)).toBe(false);
    expect(fits({ with: ['mars'], high: [0, 1e7], when: [13, 0], states: true }, moment)).toBe(true);
    expect(fits({ when: [4.87, 0] }, moment)).toBe(false);
    expect(fits({ high: [0, 1e6] }, moment)).toBe(false);
    expect(fits({ states: true }, { ...moment, states: false })).toBe(false);
  });
  it('has one name for each, and leads somewhere that exists', () => {
    expect(new Set(labels.map((l) => l.id)).size).toBe(labels.length);
    for (const l of labels) {
      expect(l.seen.length).toBeGreaterThan(0);
      if (l.holds) expect(places[l.holds]).toBeDefined();
      for (const f of l.seen) if (f.when) expect(f.when[0]).toBeGreaterThan(f.when[1]);
    }
  });
});

describe('the universe of this app', () => {
  const names = (): string[] => universe.seen.filter((s) => s.strength > 0.5).map((s) => s.id);

  it('can be held on everything that the records lie on', () => {
    for (const e of records.all) {
      let on = records.objectOf(e);
      while (on && !universe.objects[on]) on = universe.asset(on)?.on;
      if (e.where) expect(on, e.id).toBeDefined();
    }
  });
  it('shows what lies on Mars at its date, from the records', () => {
    universe.go({ object: 'mars', across: 6e6, at: [-60, 10], year: NOW - 20 });
    expect(names()).toContain('viking-1');
    expect(names()).not.toContain('perseverance');
    universe.visit('viking-1');
    expect(universe.state).toMatchObject({ object: 'mars', picked: 'viking-1' });
    universe.moved({});
    universe.moved({ year: NOW - 100 });
    expect(universe.state.picked).toBeUndefined();
  });
  it('goes to anything in the records by its name', () => {
    for (const e of records.all) {
      expect(universe.follow(`#${e.id}`), e.id).toBe(true);
      const { object, picked } = universe.state;
      expect(picked ?? universe.objects[object]?.record ?? object).toBe(e.id);
      if (picked && (e.where || records.holders(e).length)) expect(names(), e.id).toContain(e.id);
    }
  });
});

describe('the words', () => {
  it('are there for everything that can be held, at any date and from anywhere', () => {
    for (const at of Object.keys(places) as PlaceId[])
      for (let h = 5; h < 27; h += 0.7)
        for (const ago of [13.7e9, 9e9, 4.6e9, 4.5e9, 4.4e9, 3e9, 1e8, 3e5, 1e4, 2000, 0, -5e9])
          for (const states of [true, false])
            expect(telling({ at, high: 10 ** h, ago, states }).name).toBeTruthy();
    expect(telling({ at: 'mars', high: 7e6, ago: 3.8e9, states: true }).say).toContain('Water cuts valleys');
    expect(telling({ at: 'earth', high: 1e7, ago: 500, states: false }).say).not.toContain('States');
  });
});
