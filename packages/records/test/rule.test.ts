import { describe, expect, it } from 'vitest';
import {
  type Entry,
  LIGHT_YEAR,
  open,
  opens,
  Records,
  readWhen,
  type State,
  strength,
  touchable,
  year,
} from '../src/index.ts';

const world = open();
const on = (id: string, s: Partial<State>): number =>
  strength(world, world.get(id)!, { object: 'earth', across: 3e6, year: 1776, stretch: 4, ...s });

describe('one rule for everything', () => {
  it('shows a star with the galaxy round it, and hides it when the galaxy is a dot', () => {
    expect(on('cygnus-x-1', { object: 'cygnus-x-1', across: 1e11, year: 2000 })).toBe(1);
    expect(on('cygnus-x-1', { object: 'galaxy', across: 1e4 * LIGHT_YEAR, year: 2000 })).toBe(1);
    expect(on('cygnus-x-1', { object: 'galaxy', across: 1e6 * LIGHT_YEAR, year: 2000 })).toBe(0);
  });
  it('shows a continent from far off and in its own time, and not in a street', () => {
    expect(on('pangaea', { across: 2e7, year: -2.5e8, stretch: 2e7 })).toBe(1);
    expect(on('pangaea', { across: 1e5, year: -2.5e8, stretch: 2e7 })).toBe(0);
    expect(on('pangaea', { across: 2e7, year: 1776 })).toBe(0);
  });
  it('shows an empire for as long as it lasts', () => {
    expect(on('british-empire', { across: 1e7 })).toBe(1);
    expect(on('british-empire', { across: 1e7, year: 1500 })).toBe(0);
  });
  it('shows a battle for a while, and never in a clock of ages', () => {
    const battle = 'battle-of-the-monongahela';
    expect(on(battle, { year: 1755.52 })).toBeGreaterThan(0.9);
    expect(on(battle, { year: 1790 })).toBe(0);
    expect(on(battle, { year: 1755.52, stretch: 1e6 })).toBe(0);
  });
  it('shows a person where the view is, and not on the other side of the world', () => {
    const view = { year: 1750, reach: 2e6 };
    expect(on('benjamin-franklin', { ...view, at: [-75, 40] })).toBe(1);
    expect(on('benjamin-franklin', { ...view, at: [105, -40] })).toBe(0);
    expect(on('benjamin-franklin', { ...view, at: [-75, 40], lens: 'animals' })).toBe(0);
  });
  it('shows an idea only through those who hold it', () => {
    const idea = 'lightning-is-electricity';
    expect(on(idea, { year: 1760 })).toBe(1);
    expect(on(idea, { year: 1700 })).toBe(0);
    expect(world.minds(world.get('benjamin-franklin')!, 1740)).toEqual([]);
    expect(world.minds(world.get('kite-experiment')!).map((e) => e.id)).toEqual([idea]);
  });
  it('keeps what is picked in sight, with all that it is tied to', () => {
    const far = { year: 1752.45, across: 5e8 };
    expect(on('kite-experiment', far)).toBe(0);
    expect(on('kite-experiment', { ...far, picked: 'benjamin-franklin' })).toBe(1);
  });
  it('shows what holds the object that is held, and not what is on another', () => {
    expect(world.within('earth')).toEqual(['earth', 'solar-system', 'galaxy', 'universe']);
    expect(on('halleys-comet', { across: 1e12 })).toBe(1);
    expect(on('boston', { object: 'solar-system' })).toBe(0);
  });
  it('lets a thing be touched when there is something to open', () => {
    expect(touchable(world.get('kite-experiment')!, 1)).toBe(true);
    expect(touchable(world.get('kite-experiment')!, 0.3)).toBe(false);
    expect(opens(world.get('nantes')!)).toBe(false);
    expect(world.plain('kite-experiment')!.ties.map((t) => t.name)).toContain('Benjamin Franklin');
  });
  it('knows the ground of other bodies', () => {
    const of = { source: 's', matters: { across: 1e8, over: 1e10 } };
    const planet = { ...of, type: 'planet', when: '../..', where: world.get('uranus')!.where! };
    const mars: Entry = { ...planet, id: 'mars', name: 'Mars', size: 6.779e6 };
    const moon: Entry = { ...planet, id: 'moon', name: 'The Moon', size: 3.4748e6 };
    const peak: Entry = {
      ...of,
      id: 'olympus-mons',
      type: 'mountain',
      name: 'Olympus Mons',
      when: 'Y-37E8S2/..',
      where: [{ at: { on: 'mars', point: [226.2, 18.65] } }],
    };
    const walker: Entry = {
      ...of,
      id: 'walker',
      type: 'person',
      name: 'Somebody',
      where: [
        { at: { on: 'earth', point: [-80.6, 28.6] }, when: '1969-07-10/1969-07-16' },
        { at: { on: 'moon', point: [23.47, 0.67] }, when: '1969-07-20/1969-07-21' },
        { at: { on: 'earth', point: [-169, 13] }, when: '1969-07-24' },
      ],
    };
    const w = new Records([mars, moon, peak, walker], {}, []);
    const at = (e: Entry, object: string, when: number, more: Partial<State> = {}): number =>
      strength(w, e, { object, year: when, across: 1e6, stretch: 0.001, ...more });
    expect(w.troubles).toEqual([]);
    expect(at(peak, 'mars', 2000, { at: [-133.8, 18], reach: 5e5 })).toBe(1);
    expect(at(peak, 'mars', 2000, { at: [40, 18], reach: 5e5 })).toBe(0);
    expect(at(peak, 'earth', 2000)).toBe(0);
    expect(w.where(walker, year(1969, 7, 21))?.on).toBe('moon');
    expect(at(walker, 'moon', year(1969, 7, 21))).toBe(1);
    expect(at(walker, 'earth', year(1969, 7, 21))).toBe(0);
    expect(w.where(walker, year(1969, 7, 18))).toMatchObject({ on: 'earth', lost: true });
    expect(w.path(walker, 'moon')).toHaveLength(2);
  });
  it('takes a type that it has never heard of', () => {
    const wreck: Entry = {
      id: 'a-wreck',
      type: 'wreck',
      name: 'A wreck',
      say: 'It sank.',
      when: '1700-03',
      source: 's',
      matters: { across: 1e6, over: 200 },
      where: [{ at: { on: 'earth', point: [0, 0] } }],
    };
    const w = new Records([wreck], {}, [{ id: 'wrecks', name: 'Wrecks', tags: ['wreck'] }]);
    const seen = w.worth({
      object: 'earth',
      across: 5e5,
      year: 1700.2,
      stretch: 4,
      lens: 'wrecks',
      at: [1, 1],
      reach: 5e5,
    });
    expect(seen.map((x) => [x.entry.id, touchable(x.entry, x.strength)])).toEqual([['a-wreck', true]]);
  });
  it('shows an electron only in what has one', () => {
    const e = world.get('electron')!;
    expect(on('electron', { year: 1897.33, across: 1e6 })).toBeCloseTo(1);
    expect(on('electron', { year: 1700, across: 1e6 })).toBe(0);
    expect(world.arrival(e)?.at.id).toBe('electron-is-found');
  });
  it('takes any tag as a lens, with all that is under it', () => {
    const through = (id: string, lens: string): boolean => world.through(world.get(id)!, lens);
    expect(through('staten-island-conference', 'event')).toBe(true);
    expect(through('staten-island-conference', 'wars')).toBe(false);
    expect(through('lexington-and-concord', 'wars')).toBe(true);
    expect(through('ford-model-t', 'machine')).toBe(true);
    expect(world.search('car').map((e) => e.id)).toContain('ford-model-t');
    expect(world.search('human electricity').map((e) => e.id)).toContain('benjamin-franklin');
  });
  it('calls a city by the name of its time', () => {
    const e = world.get('istanbul')!;
    expect([-300, 329, 1000, 1453.4, 1931, 2026].map((y) => world.nameAt(e, y))).toEqual([
      'Byzantion',
      'Byzantion',
      'Constantinople',
      'Constantinople',
      'Istanbul',
      'Istanbul',
    ]);
    expect(world.search('constantinople')[0]?.id).toMatch(/istanbul|constantinople-falls/);
    expect(world.search('byzantion').map((x) => x.id)).toEqual(['istanbul']);
  });
  it('tells a journey with the names of its time', () => {
    const cities = ['tokyo', 'beijing', 'beijing', 'new-york', 'mumbai', 'batavia'];
    const years = [1721, 1290, 1700, 1650, 1900, 1770];
    expect(cities.map((id, i) => world.nameAt(world.get(id)!, years[i]!))).toEqual([
      'Edo',
      'Dadu',
      'Beijing',
      'New Amsterdam',
      'Bombay',
      'Batavia',
    ]);
    const titles = world.all.flatMap((e) => world.steps(e)).map((s) => s.title);
    expect(titles).not.toContain('Jakarta');
  });
  it('says since when there have been things of a sort', () => {
    const from = (id: string): number => readWhen(world.tags[id]!.when!).from;
    for (const [id, t] of Object.entries(world.tags)) {
      if (!t.when) continue;
      expect(world.sources[t.source!], id).toBeDefined();
      // what is of a narrower sort is of the wider one too, so the wider one can't be younger
      for (const up of t.in ?? [])
        if (world.tags[up]?.when) expect(from(up), id).toBeLessThanOrEqual(from(id));
    }
    expect(from('star')).toBeLessThan(-1.3e10);
    expect(readWhen(world.tags.ship!.when!).to).toBeGreaterThan(2026);
  });
  it('has something to read about every planet', () => {
    const planets = 'mercury venus earth mars jupiter saturn uranus neptune'.split(' ');
    for (const id of planets) expect(world.get(id)?.history, id).toBe(id);
    for (const id of planets.filter((p) => p !== 'earth')) expect(world.plain(id)?.say, id).toBeTruthy();
  });
  it('keeps the Moon with the Earth, all through the year', () => {
    const moon = world.get('moon')!;
    expect(world.within('moon')).toEqual(['moon', 'earth', 'solar-system', 'galaxy', 'universe']);
    for (const y of [1969.5, 2000.1, 2000.6]) {
      const far = Math.hypot(...world.where(moon, y)!.space!);
      expect(far).toBeGreaterThan(3.6e8);
      expect(far).toBeLessThan(4.1e8);
    }
    expect(world.search('red dwarf')[0]?.id).toBe('red-dwarf');
    expect(world.search('proxima')[0]?.id).toBe('red-dwarf');
  });
});
