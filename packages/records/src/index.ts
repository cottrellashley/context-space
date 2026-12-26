import type { Shelf } from './check.ts';
import events from './data/events.json';
import ideas from './data/ideas.json';
import lenses from './data/lenses.json';
import people from './data/people.json';
import places from './data/places.json';
import sources from './data/sources.json';
import states from './data/states.json';
import things from './data/things.json';
import types from './data/types.json';
import type { Entry, Look, Source } from './types.ts';
import { Records } from './world.ts';

export * from './check.ts';
export * from './ground.ts';
export * from './pace.ts';
export * from './rule.ts';
export * from './types.ts';
export * from './when.ts';
export * from './world.ts';

/** How each type is marked. */
export const looks = types as Readonly<Record<string, Look>>;
/** Every file in `data/added` is taken in as it is. To add something, add a file. */
const added = Object.values(
  import.meta.glob<{ entries: readonly unknown[]; sources?: Readonly<Record<string, Source>> }>(
    './data/added/*.json',
    { eager: true, import: 'default' },
  ),
);

/** All that is here, for checking something new against. */
export const shelf = (): Shelf => ({
  entries: [
    ...[places, people, events, things, ideas, states].flat(),
    ...added.flatMap((f) => f.entries),
  ] as unknown as Entry[],
  sources: Object.assign({}, sources, ...added.map((f) => f.sources ?? {})),
  lenses,
  looks,
});

export const open = (): Records => {
  const { entries, sources, lenses } = shelf();
  return new Records(entries, sources, lenses);
};
