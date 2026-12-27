import { atlasOf, type Mark } from '@hkp/finder';
import { DAY, type Entry, strength } from '@hkp/records';
import { describe, expect, it } from 'vitest';
import { read, write } from './address.ts';
import { nameAt } from './asset.ts';
import { atlasShelf, recordShelf } from './shelves.ts';
import type { State } from './state.ts';
import { make, names, records, start } from './testing/universe.ts';
import { Universe } from './universe.ts';

describe('one state', () => {
  it('answers at once when any one of the four is changed', () => {
    const u = make();
    const views = [names(u).join()];
    for (const goal of [{ across: 3e5 }, { year: 1747.5 }, { lens: 'people' }, { object: 'moon' }]) {
      u.go(goal);
      views.push(names(u).join());
    }
    expect(new Set(views).size).toBe(5);
    expect(views[4]).toBe('');
  });

  it('gives the same view for the same state, from wherever it is reached', () => {
    const u = make();
    const there = { across: 2e6, year: 1757.6, at: [-20, 48] as const };
    u.go(there);
    const first = names(u);
    u.go({ across: 1e7, year: -300, at: [100, 10] });
    u.seen;
    u.go(there);
    expect(names(u)).toEqual(first);
  });

  it('leaves the journey to whoever carries the eye, and does the rest at once', () => {
    const u = make();
    const asked: object[] = [];
    u.carry((j) => asked.push(j));
    u.go({ year: 1066.5, lens: 'people' });
    expect(u.state.lens).toBe('people');
    expect(u.state.year).toBe(start.year);
    expect(asked).toEqual([{ year: 1066.5 }]);
    u.moved({ year: 1066.5 });
    expect(u.state.year).toBe(1066.5);
  });

  it('tells a page only when what it asked about is different', () => {
    const u = make();
    const told: (string | undefined)[] = [];
    const stop = u.watch(
      (s) => s.page,
      (page) => told.push(page),
    );
    u.moved({ year: 1755 });
    u.go({ page: 'albany-congress' });
    u.moved({ year: 1756 });
    stop();
    u.go({ page: null });
    expect(told).toEqual([undefined, 'albany-congress']);
  });
});

describe('the rule', () => {
  it('gives every record what it has by the rule that is written down in the records', () => {
    const u = make();
    let [compared, shown] = [0, 0];
    for (const goal of [
      { year: 1754.48, across: 3e6, at: [-75, 41] },
      { year: 1757.7, across: 6e6, at: [-30, 45] },
      { year: 1776.52, across: 1e6, at: [-75, 40], lens: 'people' },
      { year: 1752.46, across: 3e6, at: [-75, 40], picked: 'benjamin-franklin' },
      { year: 1752.46, across: 6e7, at: [-60, 40], picked: 'kite-experiment' },
      { year: 1066.6, across: 1.2e7, at: [0, 45] },
      { year: 1769.8, across: 2e7, at: [170, -30], picked: 'james-cook' },
      { year: 1790.4, across: 4e6, at: [-75, 40] },
      { year: -44, across: 5e6, at: [15, 42], lens: 'states' },
      { year: 1999.5, across: 1.2e7, at: [-30, 20], lens: 'animals' },
      { year: 1815.4, across: 4e6, at: [118, -8], lens: 'eruptions' },
      { year: -2.5e8, across: 1.5e7, at: [10, 0], stretch: 2e7 },
      { year: 1759.2, across: 1e12, at: [0, 0] },
      { year: 1759.2, across: 1e12, at: [0, 0], object: 'solar-system', lens: 'sky' },
      { year: 1990, across: 1e20, at: [0, 0], object: 'galaxy' },
      { year: 2015, across: 5e6, at: [140, 0], object: 'mars', stretch: 10 },
      { year: -3.4e9, across: 5e6, at: [230, 10], object: 'mars', stretch: 1e8 },
    ] as (Partial<State> & { stretch?: number })[]) {
      const { stretch: clock, ...state } = goal;
      u.go({ object: 'earth', lens: 'everything', picked: null, ...state });
      u.moved({}, { corner: 0.8, off: 2, room: 1e6, ...(clock && { stretch: clock }) });
      const { stretch, reach } = u;
      const seen = new Map(u.seen.map((s) => [s.id, s.strength]));
      for (const e of records.all) {
        const { from, to } = records.span(e);
        // while nobody knows where somebody was, there is no place to show them in. What is over is where it was last
        const { year } = u.state;
        const known = !e.where || year < from || year > to || records.where(e, year);
        const should = known ? strength(records, e, { ...u.state, stretch, reach }) : 0;
        const off = Math.abs((seen.get(e.id) ?? 0) - (should < 0.004 ? 0 : should));
        // the last place that is known can be some months older than the end
        expect(off, `${e.id} in ${JSON.stringify(goal)}`).toBeLessThan(year > to ? 0.03 : 0.005);
        compared++;
        if (should > 0.004) shown++;
      }
    }
    expect(compared).toBeGreaterThan(2000);
    expect(shown).toBeGreaterThan(150);
  });

  it('follows the example in the laws', () => {
    const u = make();
    u.go({ across: 2.5e6, year: 1754.5, at: [-74, 42], lens: 'everything' });
    expect(names(u)).toContain('albany-congress');
    u.go({ year: 1764.5 });
    expect(names(u)).not.toContain('albany-congress');
    u.go({ year: 1754.5, object: 'sun' });
    expect(names(u)).not.toContain('albany-congress');
  });

  it('shows what is picked and everything tied to it, through any lens', () => {
    const u = make();
    const event = u.asset('albany-congress')!;
    u.visit('albany-congress');
    u.go({ lens: 'eruptions', across: 9e6 });
    const there = event.links.filter((l) => l.as === 'there').map((l) => l.to);
    expect(there.length).toBeGreaterThan(1);
    expect(names(u)).toEqual(expect.arrayContaining(['albany-congress', ...there]));
    u.pick(null);
    expect(names(u)).toEqual([]);
  });

  it('takes in a person that nobody prepared for', () => {
    const someone: Entry = {
      id: 'mary-somebody',
      type: 'human',
      name: 'Mary Somebody',
      when: '1720/1790',
      where: [
        { at: { on: 'earth', point: [-3.2, 55.95] }, when: '1720/1750-05' },
        { at: { on: 'earth', point: [-0.12, 51.5] }, when: '1750-06/1790' },
      ],
      matters: { across: 2e6, over: 200 },
      source: 'wp-herschel',
    };
    const u = make([someone]);
    const near = { across: 5e5, lens: 'everything' };
    u.go({ ...near, year: 1740, at: [-3.2, 55.9] });
    expect(names(u)).toContain('mary-somebody');
    u.go({ year: 1760 });
    expect(names(u)).not.toContain('mary-somebody');
    u.go({ at: [-0.1, 51.5] });
    expect(names(u)).toContain('mary-somebody');
    u.go({ year: 1800 });
    expect(names(u)).not.toContain('mary-somebody');
    u.go({ year: 1760, across: 9e6 });
    expect(names(u)).not.toContain('mary-somebody');
    u.visit('mary-somebody');
    expect(names(u)).toContain('mary-somebody');
  });

  it('puts an idea where somebody holds it, and nowhere before anybody did', () => {
    const u = make();
    const franklin = u.asset('benjamin-franklin')!;
    u.visit('benjamin-franklin', { year: 1752.5 });
    u.go({ at: [-75.15, 39.95], across: 1e6 });
    expect(franklin.links.map((l) => l.to)).toContain('lightning-is-electricity');
    expect(u.ideas.map((i) => i.asset.id)).toContain('lightning-is-electricity');
    expect(u.ideas[0]!.by).toContain('benjamin-franklin');
    // a lens for ideas shows them, though nobody who holds one is in it
    u.go({ lens: 'ideas', picked: null, track: null });
    expect(names(u)).toContain('lightning-is-electricity');
    expect(names(u)).not.toContain('benjamin-franklin');
    expect(u.ideasOf('benjamin-franklin').map((a) => a.id)).toEqual(['lightning-is-electricity']);
    u.go({ year: 1730 });
    expect(u.ideas).toEqual([]);
    expect(u.ideasOf('benjamin-franklin')).toEqual([]);
  });

  it('chooses by tag, and has to be told of a new one nowhere', () => {
    const at = { on: 'earth', point: [2.35, 48.85] } as const;
    const about = { matters: { across: 5e6, over: 500 }, source: 'wp-herschel', say: 'Something.' };
    const entries = [
      {
        ...about,
        id: 'a-chemist',
        type: 'human',
        name: 'A chemist',
        when: '1743/1794',
        where: [{ at }],
        tags: ['human', 'chemistry'],
      },
      {
        ...about,
        id: 'a-general',
        type: 'human',
        name: 'A general',
        when: '1743/1794',
        where: [{ at }],
        tags: ['human', 'warfare'],
      },
    ] as unknown as Entry[];
    const u = make(entries);
    u.go({ year: 1770, across: 2e6, at: [2, 48], lens: 'people' });
    expect(names(u)).toEqual(expect.arrayContaining(['a-chemist', 'a-general']));
    u.go({ lens: 'chemistry' });
    expect(names(u)).toContain('a-chemist');
    expect(names(u)).not.toContain('a-general');
  });

  it('shows one thing once, in the form that a person wrote', () => {
    const own: Entry = {
      id: 'hastings',
      type: 'event',
      kind: 'battle',
      name: 'Hastings',
      say: 'William of Normandy wins England.',
      when: '1066-10-14',
      where: [{ at: { on: 'earth', point: [0.49, 50.91] } }],
      matters: { across: 2e7, over: 900 },
      same: { wikidata: 'Q2' },
      source: 'wp-herschel',
    };
    const view = { year: 1066.8, across: 1e6, at: [0, 51] as const };
    const without = make();
    without.go(view);
    expect(names(without)).toContain('Q2');
    const u = make([own]);
    u.go(view);
    expect(names(u)).toContain('hastings');
    expect(names(u)).not.toContain('Q2');
  });

  it('tells of a city in the words of its record, and as large as an atlas says that it was', () => {
    const town = (id: string, when: string): Entry =>
      ({
        ...{ id, name: id, type: 'place', kind: 'city', tags: ['city'], when, say: 'A city.' },
        ...{ where: [{ at: { on: 'earth', point: [-99.1, 19.4] } }], same: { atlas: 'city-1' } },
        ...{ matters: { across: 4e6, over: 2e4 }, source: 'natural-earth' },
      }) as Entry;
    const u = make([town('old-town', '1325/1521'), town('new-town', '1521/..')]);
    const count = (from: number, to: number, size: [number, number], across: number): Mark => ({
      ...{ of: 'city-1', name: 'The town', sort: { type: 'place', kind: 'city', in: 'people' } },
      ...{ from, to, at: [-99.2, 19.5], across, over: 5000, size, quiet: true },
    });
    const source = { title: 'Counts', url: 'https://c.example', licence: 'open' };
    const counts = [
      count(1300, 1600, [50_000, 200_000], 3e7),
      count(1600, 1900, [200_000, 800_000], 2e6),
      count(1900, 2100, [800_000, 8e6], 3e7),
    ];
    u.add(atlasShelf('earth', atlasOf(counts, { name: 'Cities', source }), u.finder('earth')));
    u.moved({}, { corner: 0.8, off: 2, room: 200, stretch: 100 });
    const town_ = (year: number, across: number) => {
      u.go({ year, across, at: [-99, 19] });
      return u.seen.filter((s) => s.strength > 0.5 && /town|city-1/.test(s.id));
    };
    // it is seen from as far as its size deserves, always as one thing, and at the place that its record gives
    const [old, ...none] = town_(1450, 2e7);
    expect([old!.id, none.length, old!.size, old!.at]).toEqual(['old-town', 0, 100_000, [-99.1, 19.4]]);
    expect(old!.strength).toBe(1);
    expect(town_(1750, 2e7)).toEqual([]);
    // its record alone can be seen from here, and the size is still known
    expect(town_(1750, 3e6).map((s) => [s.id, Math.round(s.size!)])).toEqual([['new-town', 400_000]]);
    expect(town_(2000, 2e7).map((s) => [s.id, Math.round(s.size!)])).toEqual([['new-town', 2_529_822]]);
    // the atlas knows of it before the record says that it was there
    expect(town_(1310, 2e7)).toEqual([]);
    // whatever name it is called by, it leads to the one of that date
    u.visit('city-1', { year: 1400 });
    expect(u.state).toMatchObject({ picked: 'old-town', year: 1400 });
    expect(u.follow('#city-1?year=1990')).toBe(true);
    expect(u.state).toMatchObject({ picked: 'new-town', year: 1990 });
  });

  it('calls a city from an atlas by the name that it had at the date', () => {
    const mark = (name: string, from: number, to: number): Mark => ({
      ...{ of: 'city-2', name, sort: { type: 'place', kind: 'city', in: 'people' } },
      ...{ from, to, at: [44.5, 48.7], across: 3e7, over: 5000, quiet: true },
    });
    const marks = [
      mark('Volgograd', 1961, 2100),
      mark('Tsaritsyn', 1800, 1925),
      mark('Stalingrad', 1925, 1961),
    ];
    const source = { title: 'Counts', url: 'https://c.example', licence: 'open' };
    const u = make([]);
    u.add(atlasShelf('earth', atlasOf(marks, { name: 'Cities', source }), u.finder('earth')));
    u.moved({}, { corner: 0.8, off: 2, room: 200, stretch: 100 });
    const nameIn = (year: number) => {
      u.go({ year, across: 2e6, at: [44, 48] });
      return nameAt(u.seen.find((s) => s.id === 'city-2')!.asset, year);
    };
    expect([1850, 1942, 2000, 1900].map(nameIn)).toEqual([
      'Tsaritsyn',
      'Stalingrad',
      'Volgograd',
      'Tsaritsyn',
    ]);
    expect(u.asset('city-2')!.name).toBe('Volgograd');
  });

  it('lets only what has something behind it be picked', () => {
    const u = make();
    u.go({ year: 1754.5, across: 6e4, at: [-71.1, 42.37] });
    const seen = new Map(u.seen.map((s) => [s.id, s]));
    expect(seen.get('cambridge')).toMatchObject({ strength: 1, touch: false });
    expect(u.seen.some((s) => s.touch)).toBe(true);
  });
});

describe('going along with somebody', () => {
  it('meets whoever is alive at this date at this date, and anybody else at their best one', () => {
    const u = make();
    u.go({ year: 1750.3, across: 8e6 });
    u.visit('benjamin-franklin');
    expect(u.state).toMatchObject({ year: 1750.3, track: 'benjamin-franklin', running: true });
    expect(u.state.at[0]).toBeCloseTo(-75, 0);
    u.visit('laki-1783');
    expect(u.state.year).toBeCloseTo(1783.4, 0);
    expect(u.state).toMatchObject({ picked: 'laki-1783', track: 'benjamin-franklin', running: false });
    u.visit('tambora-1815');
    expect(u.state.track).toBeUndefined();
  });

  it('comes closer to something, and stays as close as it is', () => {
    const u = make();
    u.go({ across: 2e7 });
    u.visit('laki-1783');
    expect(u.state.across).toBe(3e6);
    u.go({ across: 1.5e6 });
    u.visit('tambora-1815');
    expect(u.state.across).toBe(1.5e6);
    u.visit('curiosity');
    expect(u.state).toMatchObject({ object: 'mars', across: 9e5 });
    // what is seen from here already is not a reason to go further away
    u.go({ object: 'earth', year: 1752.46, across: 2e5, at: [-75, 40] });
    expect(u.seen.find((s) => s.id === 'kite-experiment')!.strength).toBeGreaterThan(0.5);
    u.visit('kite-experiment');
    expect(u.state).toMatchObject({ picked: 'kite-experiment', across: 2e5 });
  });

  it('reaches an idea through somebody who held it', () => {
    const u = make();
    u.visit('lightning-is-electricity');
    expect(u.state).toMatchObject({ object: 'earth', picked: 'lightning-is-electricity' });
    expect(names(u)).toContain('lightning-is-electricity');
  });
});

/** What the history of a browser does with the steps. */
function history(u: Universe) {
  const links = [u.address];
  let at = 0;
  u.onstep((left, came) => {
    links.splice(at, links.length, left, came);
    at++;
  });
  return {
    links,
    back: () => at > 0 && u.follow(links[--at]!, true),
  };
}
const near = (a: Universe['state'], b: Universe['state']): void => {
  expect({ ...a, year: 0, at: 0, across: 0 }).toEqual({ ...b, year: 0, at: 0, across: 0 });
  expect(Math.abs(a.year - b.year)).toBeLessThan(DAY / 5);
  expect(a.at[0]).toBeCloseTo(b.at[0], 1);
  expect(a.at[1]).toBeCloseTo(b.at[1], 1);
  expect(a.across / b.across).toBeCloseTo(1, 2);
};

describe('pages and links', () => {
  it('goes three pages deep and comes back to where the universe was left', () => {
    const u = make();
    const steps = history(u);
    const left = u.state;
    u.visit('albany-congress', { page: 'albany-congress' });
    const first = u.state;
    u.visit('benjamin-franklin', { page: 'lesson:paths' });
    u.visit('philadelphia', { page: 'philadelphia' });
    expect(u.state.page).toBe('philadelphia');
    expect(steps.back()).toBe(true);
    expect(u.state).toMatchObject({ page: 'lesson:paths', track: 'benjamin-franklin', running: false });
    steps.back();
    near(u.state, first);
    steps.back();
    near(u.state, left);
    expect(steps.back()).toBe(false);
  });

  it('comes back to where a journey was going, when it was left on the way', () => {
    const u = make();
    const steps = history(u);
    const asked: object[] = [];
    u.carry((j) => asked.push(j));
    u.visit('mars');
    u.moved({ object: 'earth', across: 4e9 }, undefined, true);
    u.visit('laki-1783');
    u.moved({ object: 'earth', across: 2e9 }, undefined, true);
    steps.back();
    expect(asked.at(-1)).toMatchObject({ object: 'mars', year: start.year, running: false });
    expect(asked.at(-1)).not.toHaveProperty('across');
    u.moved({ object: 'mars', across: 8e6 });
    steps.back();
    expect(asked.at(-1)).toMatchObject({ object: 'earth', across: start.across, at: start.at });
  });

  it('takes one step for one touch, and none for turning, zooming or a lens', () => {
    const u = make();
    const { links } = history(u);
    u.moved({ across: 3e6, at: [10, 10], year: 1700 });
    u.go({ lens: 'people' });
    u.go({ year: 1750 });
    expect(links).toHaveLength(1);
    u.visit('benjamin-franklin', { page: 'kite' });
    expect(links).toHaveLength(2);
    expect(links[0]).toContain('year=1750');
    u.go({ page: null });
    expect(links).toHaveLength(3);
    // nothing is asked for twice
    u.go({ page: null });
    expect(links).toHaveLength(3);
  });

  it('turns an open page to what is picked, if there is one about it, and never opens one', () => {
    const u = make();
    u.pages((id) => id === 'philadelphia' || id === 'boston');
    u.pick('philadelphia');
    expect(u.state).toMatchObject({ picked: 'philadelphia' });
    expect(u.state.page).toBeUndefined();
    u.go({ page: 'kite' });
    u.visit('laki-1783');
    expect(u.state.page).toBe('kite');
    u.visit('boston');
    expect(u.state.page).toBe('boston');
    u.pick('philadelphia');
    expect(u.state.page).toBe('philadelphia');
    // a link on the page keeps the page
    u.visit('boston', { page: u.state.page! });
    expect(u.state.page).toBe('philadelphia');
  });

  it('holds a thing by the name of its record as well', () => {
    const u = new Universe({
      start,
      objects: { ...make().objects, 'black-hole': { within: 'galaxy', record: 'cygnus-x-1' } },
      lenses: records.lenses,
    });
    u.add(recordShelf(records));
    u.pages((id) => records.get(id) !== undefined);
    u.go({ page: 'benjamin-franklin' });
    u.visit('cygnus-x-1');
    expect(u.state).toMatchObject({ object: 'black-hole', page: 'cygnus-x-1' });
    expect(u.state.picked).toBeUndefined();
    u.visit('earth');
    expect(u.follow('#cygnus-x-1')).toBe(true);
    expect(u.state.object).toBe('black-hole');
  });

  it('does not see from the Moon what is on the ground of the Earth', () => {
    const u = make();
    u.go({ year: 1999.5, across: 1.2e7, at: [-30, 20], lens: 'animals' });
    u.moved({}, { corner: 0.8, off: 2, room: 200, stretch: 10 });
    expect(names(u)).toContain('arctic-tern');
    u.go({ object: 'moon' });
    expect(u.seen.filter((s) => s.asset.on === 'earth' && s.at)).toEqual([]);
    expect(names(u)).not.toContain('arctic-tern');
  });

  it('picks what is in the picture without moving the universe', () => {
    const u = make();
    const { year, across, at } = u.state;
    u.pick('Q1');
    expect(u.state).toMatchObject({ year, across, at, picked: 'Q1' });
    expect(u.asset('Q1')).toMatchObject({ imported: true, source: { url: 'https://b.example/Q1' } });
  });

  it('lets go of what was picked when it is out of the picture', () => {
    const u = make();
    u.visit('laki-1783');
    const { year } = u.state;
    u.moved({ year: year + 0.1 });
    expect(u.state.picked).toBe('laki-1783');
    // not while it is still on the way there
    u.moved({ year: 1500 }, undefined, true);
    expect(u.state.picked).toBe('laki-1783');
    u.moved({ year: 1500 });
    expect(u.state.picked).toBeUndefined();
    u.visit('laki-1783');
    u.moved({});
    u.moved({ at: [120, -20] });
    expect(u.state.picked).toBeUndefined();
  });

  it('stays at the date that the reader has come to, for what can be seen then', () => {
    const u = make();
    u.go({ year: 1779.5, across: 6e6, at: [-75, 40] });
    expect(names(u)).toContain('philadelphia');
    u.visit('philadelphia');
    expect(u.state.year).toBe(1779.5);
    // from far away it is met when it is seen best
    u.go({ year: 1779.5, across: 6e6, at: [120, 30] });
    u.visit('american-revolutionary-war');
    expect(u.state.year).not.toBe(1779.5);
    u.go({ year: 1779.5 });
    u.visit('american-revolutionary-war');
    expect(u.state.year).toBe(1779.5);
  });

  it('offers only the lenses that show something on what is held', () => {
    const u = make();
    const offered = (): string[] => u.offered.map((l) => l.id);
    expect(offered()).toContain('people');
    expect(offered()).not.toContain('sky');
    u.visit('mars');
    expect(offered()).toEqual(expect.arrayContaining(['everything', 'people']));
    expect(offered()).not.toContain('animals');
    u.visit('solar-system');
    expect(offered()).toEqual(['everything', 'sky']);
  });

  it('has an address for every view, and finds the same view from it', () => {
    const u = make();
    u.visit('albany-congress');
    u.go({ lens: 'people', across: 1.25e6 });
    const [link, view] = [u.address, u.state];
    const other = make();
    expect(other.follow(link)).toBe(true);
    near(other.state, view);
    expect(other.follow('#nobody-knows-this')).toBe(false);
    expect(other.follow('#earth')).toBe(true);
  });

  it('writes and reads a link without losing anything', () => {
    const to = {
      id: 'earth',
      year: -479.5,
      across: 9e5,
      at: [23, 38] as const,
      lens: 'people',
      page: 'a b&c',
    };
    expect(read(write(to))).toEqual(to);
    expect(read('#benjamin-franklin')).toEqual({ id: 'benjamin-franklin' });
    expect(write({ id: 'kite', page: 'kite' })).toBe('#kite?page');
    expect(read('#kite?page')).toEqual({ id: 'kite', page: 'kite' });
    expect(write({ id: 'earth', page: 'lesson:paths' })).toBe('#earth?page=lesson:paths');
    expect(read('#earth?year=soon&across=-3&at=1')).toEqual({ id: 'earth' });
    expect(read('/a/page')).toBeUndefined();
    expect(read('#%E0%A4%A')).toBeUndefined();
  });
});
