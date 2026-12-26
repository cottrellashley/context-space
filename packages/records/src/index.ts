import type { Recipe, Shelf } from './check.ts';
import events from './data/events.json';
import ideas from './data/ideas.json';
import lenses from './data/lenses.json';
import people from './data/people.json';
import places from './data/places.json';
import sources from './data/sources.json';
import states from './data/states.json';
import words from './data/tags.json';
import things from './data/things.json';
import { filled, looksOf, type Tags } from './tags.ts';
import type { Written } from './types.ts';
import { Records } from './world.ts';

export * from './check.ts';
export * from './ground.ts';
export * from './pace.ts';
export * from './rule.ts';
export * from './tags.ts';
export * from './types.ts';
export * from './when.ts';
export * from './world.ts';

/** Every folder in `data/added` is taken in as it is. To add something, add a folder with a recipe in it. */
const added = Object.values(
  import.meta.glob<Recipe>('./data/added/*/recipe.json', { eager: true, import: 'default' }),
);
export const tags: Tags = Object.assign({}, words, ...added.map((f) => f.tags ?? {}));
/** How each sort of thing is marked, by its `type`. */
export const looks = looksOf(tags);

/** All that is here, for checking something new against. */
export const shelf = (): Shelf => ({
  assets: [
    ...([people, places, events, things, ideas, states].flat() as unknown as Written[]),
    ...added.flatMap((f) => f.assets),
  ],
  sources: Object.assign({}, sources, ...added.map((f) => f.sources ?? {})),
  tags,
});

export const open = (): Records => {
  const { assets, sources, tags } = shelf();
  return new Records(
    assets.map((a) => filled(a, tags)),
    sources,
    lenses,
    tags,
  );
};
