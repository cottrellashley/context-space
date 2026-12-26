import { describe, expect, it } from 'vitest';
import { assets } from '../src/assets.ts';
import { Eye } from '../src/eye.ts';
import { type PlaceId, places } from '../src/places.ts';
import { telling } from '../src/tellings.ts';
import { fits, type Lens, Universe } from '../src/universe.ts';

describe('where a thing is found', () => {
  const state = { at: 'mars', high: 7e6, ago: 10, lens: 'all' } as const;
  it('asks about what is held, how far off, when and the lens', () => {
    expect(fits({}, state)).toBe(true);
    expect(fits({ with: ['earth'] }, state)).toBe(false);
    expect(fits({ with: ['mars'], high: [0, 1e7], when: [13, 0], lens: ['all'] }, state)).toBe(true);
    expect(fits({ when: [4.87, 0] }, state)).toBe(false);
    expect(fits({ high: [0, 1e6] }, state)).toBe(false);
    expect(fits({ lens: ['nations'] }, state)).toBe(false);
  });
});
describe('the assets', () => {
  it('have names of their own, and lead somewhere that exists', () => {
    expect(new Set(assets.map((a) => a.id)).size).toBe(assets.length);
    for (const a of assets) {
      expect(a.seen.length).toBeGreaterThan(0);
      for (const id of [a.holds, a.on]) if (id) expect(places[id]).toBeDefined();
      for (const f of a.seen) if (f.when) expect(f.when[0]).toBeGreaterThan(f.when[1]);
      if (a.on) expect([a.lon, a.lat, a.close].every(Number.isFinite)).toBe(true);
    }
  });
  it('come and go with the date, and what watches is told once', () => {
    const eye = new Eye();
    eye.place = places.mars;
    eye.high = 7e6;
    const u = new Universe(eye, assets, 60);
    let told = 0;
    u.watch(() => told++);
    const here = (): string[] => {
      u.settle();
      return u.here.map((a) => a.id);
    };
    expect(here()).not.toContain('viking-1');
    here();
    expect(told).toBe(1);
    u.ago = 20;
    expect(here()).toContain('viking-1');
    expect(told).toBe(2);
    u.picked = u.find('viking-1');
    u.ago = 100;
    u.settle();
    expect(u.picked).toBeUndefined();
  });
});
describe('the words', () => {
  it('are there for everything that can be held, at any date and from anywhere', () => {
    for (const at of Object.keys(places) as PlaceId[])
      for (let h = 5; h < 27; h += 0.7)
        for (const ago of [13.7e9, 9e9, 4.6e9, 4.5e9, 4.4e9, 3e9, 1e8, 3e5, 1e4, 2000, 0, -5e9])
          for (const lens of ['all', 'land', 'nations'] as Lens[])
            expect(telling({ at, high: 10 ** h, ago, lens }).name).toBeTruthy();
    expect(telling({ at: 'mars', high: 7e6, ago: 3.8e9, lens: 'all' }).say).toContain('Water cuts valleys');
    expect(telling({ at: 'earth', high: 1e7, ago: 500, lens: 'land' }).say).not.toContain('States');
  });
});
