import { type AnyAsset, type AnyFacts, type Entry, Library } from '@hkp/engine';
import { earth } from './earth/facts.ts';
import { moon } from './moon/facts.ts';
import { pendulum } from './pendulum/facts.ts';
import { stone } from './stone/facts.ts';

/** What an asset is comes with the library. How it looks is fetched the first time it is on a screen. */
const on = (facts: AnyFacts, load: () => Promise<{ default: AnyAsset }>): Entry => ({
  facts,
  load: async () => (await load()).default,
});

/** Every asset there is, one line each, in the order of their names. */
const shelf: readonly Entry[] = [
  on(earth, () => import('./earth/index.ts')),
  on(moon, () => import('./moon/index.ts')),
  on(pendulum, () => import('./pendulum/index.ts')),
  on(stone, () => import('./stone/index.ts')),
];

export const library = (): Library => new Library(shelf);
