import { type AnyAsset, type AnyFacts, type Entry, Library } from '@hkp/engine';
import { ant } from './ant/facts.ts';
import { brain } from './brain/facts.ts';
import { cell } from './cell/facts.ts';
import { crowd } from './crowd/facts.ts';
import { curlyBraces } from './curly-braces/facts.ts';
import { dinosaur } from './dinosaur/facts.ts';
import { dna } from './dna/facts.ts';
import { eye } from './eye/facts.ts';
import { handAxe } from './hand-axe/facts.ts';
import { handprint } from './handprint/facts.ts';
import { jellyfish } from './jellyfish/facts.ts';
import { leaf } from './leaf/facts.ts';
import { pendulum } from './pendulum/facts.ts';
import { person } from './person/facts.ts';
import { searchTree } from './search-tree/facts.ts';
import { stone } from './stone/facts.ts';
import { tree } from './tree/facts.ts';

/** What an asset is comes with the library. How it looks is fetched the first time it is on a screen. */
const on = (facts: AnyFacts, load: () => Promise<{ default: AnyAsset }>): Entry => ({
  facts,
  load: async () => (await load()).default,
});

/** Every asset there is, one line each, in the order of their names. */
const shelf: readonly Entry[] = [
  on(ant, () => import('./ant/index.ts')),
  on(brain, () => import('./brain/index.ts')),
  on(cell, () => import('./cell/index.ts')),
  on(crowd, () => import('./crowd/index.ts')),
  on(curlyBraces, () => import('./curly-braces/index.ts')),
  on(dinosaur, () => import('./dinosaur/index.ts')),
  on(dna, () => import('./dna/index.ts')),
  on(eye, () => import('./eye/index.ts')),
  on(handAxe, () => import('./hand-axe/index.ts')),
  on(handprint, () => import('./handprint/index.ts')),
  on(jellyfish, () => import('./jellyfish/index.ts')),
  on(leaf, () => import('./leaf/index.ts')),
  on(pendulum, () => import('./pendulum/index.ts')),
  on(person, () => import('./person/index.ts')),
  on(searchTree, () => import('./search-tree/index.ts')),
  on(stone, () => import('./stone/index.ts')),
  on(tree, () => import('./tree/index.ts')),
];

export const library = (): Library => new Library(shelf);
