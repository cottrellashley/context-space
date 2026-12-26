import { type AnyAsset, type AnyFacts, type Entry, Library } from '@hkp/engine';
import { atom } from './atom/facts.ts';
import { bubbleChamber } from './bubble-chamber/facts.ts';
import { caffeine } from './caffeine/facts.ts';
import { cubeOfLaws } from './cube-of-laws/facts.ts';
import { dice } from './dice/facts.ts';
import { galaxy } from './galaxy/facts.ts';
import { icosahedron } from './icosahedron/facts.ts';
import { lorenzAttractor } from './lorenz-attractor/facts.ts';
import { particleCollision } from './particle-collision/facts.ts';
import { pendulum } from './pendulum/facts.ts';
import { quantifiers } from './quantifiers/facts.ts';
import { saturn } from './saturn/facts.ts';
import { snowflake } from './snowflake/facts.ts';
import { stone } from './stone/facts.ts';
import { sumOverHistories } from './sum-over-histories/facts.ts';
import { sun } from './sun/facts.ts';
import { trefoilKnot } from './trefoil-knot/facts.ts';

/** What an asset is comes with the library. How it looks is fetched the first time it is on a screen. */
const on = (facts: AnyFacts, load: () => Promise<{ default: AnyAsset }>): Entry => ({
  facts,
  load: async () => (await load()).default,
});

/** Every asset there is, one line each, in the order of their names. */
const shelf: readonly Entry[] = [
  on(atom, () => import('./atom/index.ts')),
  on(bubbleChamber, () => import('./bubble-chamber/index.ts')),
  on(caffeine, () => import('./caffeine/index.ts')),
  on(cubeOfLaws, () => import('./cube-of-laws/index.ts')),
  on(dice, () => import('./dice/index.ts')),
  on(galaxy, () => import('./galaxy/index.ts')),
  on(icosahedron, () => import('./icosahedron/index.ts')),
  on(lorenzAttractor, () => import('./lorenz-attractor/index.ts')),
  on(particleCollision, () => import('./particle-collision/index.ts')),
  on(pendulum, () => import('./pendulum/index.ts')),
  on(quantifiers, () => import('./quantifiers/index.ts')),
  on(saturn, () => import('./saturn/index.ts')),
  on(snowflake, () => import('./snowflake/index.ts')),
  on(stone, () => import('./stone/index.ts')),
  on(sumOverHistories, () => import('./sum-over-histories/index.ts')),
  on(sun, () => import('./sun/index.ts')),
  on(trefoilKnot, () => import('./trefoil-knot/index.ts')),
];

export const library = (): Library => new Library(shelf);
