import events from './data/events.json';
import ideas from './data/ideas.json';
import lenses from './data/lenses.json';
import people from './data/people.json';
import places from './data/places.json';
import sources from './data/sources.json';
import states from './data/states.json';
import things from './data/things.json';
import types from './data/types.json';
import type { Entry, Look } from './types.ts';
import { Records } from './world.ts';

export * from './ground.ts';
export * from './pace.ts';
export * from './rule.ts';
export * from './types.ts';
export * from './when.ts';
export * from './world.ts';

/** How each type is marked. */
export const looks = types as Readonly<Record<string, Look>>;
/** Every record there is. To add some, add a file to `data` and name it here. */
export const files = { places, people, events, things, ideas, states };

export const open = (): Records =>
  new Records(Object.values(files).flat() as unknown as Entry[], sources, lenses);
