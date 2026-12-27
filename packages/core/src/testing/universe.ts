import { atlasOf, type Mark } from '@hkp/finder';
import { type Entry, open, Records } from '@hkp/records';
import { atlasShelf, recordShelf } from '../shelves.ts';
import type { Start } from '../state.ts';
import { Universe } from '../universe.ts';

export const records = open();
export const start: Start = {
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

const plus = (more: readonly Entry[]): Records =>
  new Records([...records.all, ...more], records.sources, records.lenses, records.tags);
/** The whole universe as it is in the records, with two battles from an atlas, and with whatever else is given. */
export function make(more: readonly Entry[] = []): Universe {
  let t = 0;
  const all = more.length ? plus(more) : records;
  const u = new Universe({
    start,
    objects: {
      universe: {},
      galaxy: { within: 'universe' },
      'solar-system': { within: 'galaxy' },
      sun: { within: 'solar-system' },
      earth: { within: 'solar-system', radius: 6.371e6 },
      mars: { within: 'solar-system', radius: 3.3895e6 },
      moon: { within: 'earth', radius: 1.7374e6 },
    },
    lenses: all.lenses,
    now: () => (t += 1),
  });
  u.add(recordShelf(all));
  const atlas = atlasOf(battles, {
    name: 'Battles',
    source: { title: 'A list', url: 'https://a.example', licence: 'open' },
    page: 'https://b.example/{id}',
  });
  u.add(atlasShelf('earth', atlas, u.finder('earth')));
  u.moved({}, { corner: 0.8, off: 2, room: 200 });
  return u;
}
/** What can be seen clearly, in the universe or in the mind. */
export const names = (u: Pick<Universe, 'seen'>): string[] => [
  ...new Set(u.seen.filter((s) => s.strength > 0.5).map((s) => s.id)),
];
