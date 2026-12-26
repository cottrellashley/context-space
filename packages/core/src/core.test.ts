import { atlasOf, byPlace, byTime, chord, type Mark, upTo, x, y, z } from '@hkp/finder';
import { DAY, type Entry, open, Records } from '@hkp/records';
import { describe, expect, it } from 'vitest';
import { read, write } from './address.ts';
import { atlasShelf, recordShelf } from './shelves.ts';
import type { State } from './state.ts';
import { Universe } from './universe.ts';

const records = open();
const start: State = {
  object: 'earth',
  across: 3e6,
  year: 1754.5,
  lens: 'everything',
  at: [-75, 41],
  running: false,
};
const battles: Mark[] = [
  ['Q1', 'Battle of the Monongahela', 1755, [-79.86, 40.4], 1e7],
  ['Q2', 'Battle of Hastings', 1066, [0.49, 50.91], 2.4e7],
].map(([of, name, year, at, across]) => ({
  of: of as string,
  name: name as string,
  sort: { type: 'event', kind: 'battle' },
  from: year as number,
  to: (year as number) + 1,
  at: at as [number, number],
  across: across as number,
  over: 900,
  more: 'a war',
}));

function make(more: readonly Entry[] = []): Universe {
  let t = 0;
  const all = more.length ? new Records([...records.all, ...more], records.sources, records.lenses) : records;
  const u = new Universe({
    start,
    objects: ['universe', 'sun', 'earth', 'moon'],
    lenses: all.lenses,
    now: () => (t += 1),
  });
  const shelf = recordShelf(all);
  u.add(shelf, shelf.placeless);
  const atlas = atlasOf(battles, {
    name: 'Battles',
    source: { title: 'A list', url: 'https://a.example', licence: 'open' },
    page: 'https://b.example/{id}',
  });
  u.add(atlasShelf('earth', atlas, u.finder('earth')));
  u.moved({}, { corner: 0.8, off: 2, room: 200 });
  return u;
}
const names = (u: Universe): string[] => [
  ...new Set(u.seen.filter((s) => s.strength > 0.5).map((s) => s.id)),
];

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
    u.pick('albany-congress');
    u.moved({ year: 1756 });
    stop();
    u.pick(null);
    expect(told).toEqual([undefined, 'albany-congress']);
  });
});

describe('the rule', () => {
  it('shows exactly what somebody who works it out for every record would show', () => {
    const u = make();
    for (const [year, across, at, lens] of [
      [1754.48, 3e6, [-75, 41], 'everything'],
      [1757.7, 6e6, [-30, 45], 'everything'],
      [1776.52, 1e6, [-75, 40], 'people'],
      [1066.6, 1.2e7, [0, 45], 'everything'],
      [1769.8, 2e7, [170, -30], 'everything'],
      [-44, 5e6, [15, 42], 'states'],
    ] as const) {
      u.go({ year, across, at, lens });
      u.moved({}, { corner: 0.8, off: 2, room: 1e6 });
      const stretch = u.change.stretch(year);
      const types = records.lenses.find((l) => l.id === lens)?.types;
      const [cx, cy, cz] = [x(at[0], at[1]), y(at[0], at[1]), z(at[1])];
      const seen = new Map(u.seen.map((s) => [`${s.id} ${s.from.toFixed(4)}`, s.strength]));
      let compared = 0;
      for (const leaf of u.finder('earth').atlases[0]!.leaves) {
        const t = leaf.marks!;
        for (let i = 0; i < t.count; i++) {
          const still = t.at[i * 4] === t.at[i * 4 + 2] && t.at[i * 4 + 1] === t.at[i * 4 + 3];
          if (!still || t.joins[i]) continue;
          const [lon, lat] = [t.at[i * 4]!, t.at[i * 4 + 1]!];
          const far = Math.hypot(x(lon, lat) - cx, y(lon, lat) - cy, z(lat) - cz);
          const should =
            byPlace(far, chord(u.reach)) *
            byTime(year, t.from[i]!, t.to[i]!, stretch) *
            upTo(t.across[i * 2]!, Math.log2(across)) *
            upTo(t.over[i]!, Math.log2(stretch)) *
            (!types || types.includes(t.sorts[t.sort[i]!]!.type) ? 1 : 0);
          expect(seen.get(`${t.id(i)} ${t.from[i]!.toFixed(4)}`) ?? 0).toBeCloseTo(
            should < 0.004 ? 0 : should,
            2,
          );
          compared++;
        }
      }
      expect(compared).toBeGreaterThan(40);
    }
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
    u.go({ lens: 'animals', across: 9e6 });
    const there = event.links.filter((l) => l.as === 'there').map((l) => l.to);
    expect(there.length).toBeGreaterThan(1);
    expect(names(u)).toEqual(expect.arrayContaining(['albany-congress', ...there]));
    u.pick(null);
    expect(names(u)).toEqual([]);
  });

  it('takes in a person that nobody prepared for', () => {
    const someone: Entry = {
      id: 'mary-somebody',
      type: 'person',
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
    u.go({ year: 1730 });
    expect(u.ideas).toEqual([]);
  });
});

describe('pages and links', () => {
  it('goes three pages deep and comes back to where the universe was left', () => {
    const u = make();
    const left = u.state;
    u.visit('albany-congress');
    const first = u.state;
    u.visit('benjamin-franklin');
    u.visit('philadelphia');
    expect(u.state.page).toBe('philadelphia');
    u.back();
    expect(u.state.page).toBe('benjamin-franklin');
    u.back();
    expect(u.state).toEqual(first);
    u.back();
    expect(u.state).toEqual(left);
    expect(u.back()).toBe(false);
  });

  it('picks what is in the picture without moving the universe', () => {
    const u = make();
    const { year, across, at } = u.state;
    u.pick('Q1');
    expect(u.state).toMatchObject({ year, across, at, page: 'Q1', picked: 'Q1' });
    expect(u.asset('Q1')).toMatchObject({ imported: true, source: { url: 'https://b.example/Q1' } });
  });

  it('has an address for every view, and finds the same view from it', () => {
    const u = make();
    u.visit('albany-congress');
    u.go({ lens: 'people', across: 1.25e6 });
    const [link, view] = [u.address, u.state];
    const other = make();
    expect(other.follow(link)).toBe(true);
    expect({ ...other.state, year: 0, at: 0 }).toEqual({ ...view, year: 0, at: 0 });
    expect(Math.abs(other.state.year - view.year)).toBeLessThan(DAY / 5);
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
    expect(read('#earth?year=soon&across=-3&at=1')).toEqual({ id: 'earth' });
    expect(read('/a/page')).toBeUndefined();
    expect(read('#%E0%A4%A')).toBeUndefined();
  });
});
