import { sources, things } from '@hkp/chosen';
import { chosenShelf, type Held, recordShelf, Universe } from '@hkp/core';
import { open } from '@hkp/records';
import { PLANET_IDS, type PlaceId, places } from './places.ts';
import { ideaShelf } from './portals/shelf.ts';
import { mindShelf, spotIn } from './together.ts';

/** The clock of the picture counts the years before this one, and the universe counts the years of the calendar. */
export const NOW = 2026;
/** All the land is one, and about to break. */
export const START = 2.35e8;

/** Everything that somebody has written a record of. */
export const records = open();

/** What each object belongs to. It is not always what carries it: the Earth goes round the Sun, in the Solar System. */
function within(id: PlaceId): PlaceId | undefined {
  if (id === 'universe') return undefined;
  if (id === 'galaxy') return 'universe';
  if (id === 'moon') return 'earth';
  return id === 'sun' || id === 'comet' || (PLANET_IDS as readonly PlaceId[]).includes(id)
    ? 'solar-system'
    : 'galaxy';
}
/** Objects that a record is about under another name: the black hole on the map is a real one. */
const NAMED: Partial<Record<PlaceId, { readonly record: string }>> = {
  'black-hole': { record: 'cygnus-x-1' },
  comet: { record: 'halleys-comet' },
};
/** The object that a record is about, if it has another name. */
export const objectOf = (record: string): string | undefined =>
  Object.entries(NAMED).find(([, n]) => n.record === record)?.[0];
const objects: Readonly<Record<string, Held>> = Object.fromEntries(
  Object.values(places).map((p) => [
    p.id,
    { within: within(p.id), ...(p.radius && { radius: p.radius }), ...NAMED[p.id] },
  ]),
);

/**
 * The one universe. The names in the picture, the mini-map, the page beside it and a link from outside all read its state
 * and ask it for another, and `main.ts` carries the eye there.
 */
export const universe = new Universe({
  start: {
    ...{ object: 'earth', across: 1.3e7, at: [20, 20], lens: 'everything', running: false },
    year: NOW - START,
    shown: 'universe',
  },
  objects,
  lenses: records.lenses,
});
universe.add(recordShelf(records));
universe.add(chosenShelf(things, sources, records));
universe.add(mindShelf(universe));
universe.add(ideaShelf());
universe.mind.places(spotIn(universe));
