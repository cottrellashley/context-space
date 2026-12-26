import { type AnyAsset, type AnyFacts, type Entry, Library } from '@hkp/engine';
import { downQuark } from './down-quark/facts.ts';
import { drop } from './drop/facts.ts';
import { hydrogen } from './hydrogen/facts.ts';
import { neutron } from './neutron/facts.ts';
import { oxygen } from './oxygen/facts.ts';
import { oxygenNucleus } from './oxygen-nucleus/facts.ts';
import { pendulum } from './pendulum/facts.ts';
import { proton } from './proton/facts.ts';
import { stone } from './stone/facts.ts';
import { tangentVector } from './tangent-vector/facts.ts';
import { upQuark } from './up-quark/facts.ts';
import { waterMolecule } from './water-molecule/facts.ts';

/** What an asset is comes with the library. How it looks is fetched the first time it is on a screen. */
const on = (facts: AnyFacts, load: () => Promise<{ default: AnyAsset }>): Entry => ({
  facts,
  load: async () => (await load()).default,
});

/** Every asset there is, one line each, in the order of their names. */
const shelf: readonly Entry[] = [
  on(downQuark, () => import('./down-quark/index.ts')),
  on(drop, () => import('./drop/index.ts')),
  on(hydrogen, () => import('./hydrogen/index.ts')),
  on(neutron, () => import('./neutron/index.ts')),
  on(oxygen, () => import('./oxygen/index.ts')),
  on(oxygenNucleus, () => import('./oxygen-nucleus/index.ts')),
  on(pendulum, () => import('./pendulum/index.ts')),
  on(proton, () => import('./proton/index.ts')),
  on(stone, () => import('./stone/index.ts')),
  on(tangentVector, () => import('./tangent-vector/index.ts')),
  on(upQuark, () => import('./up-quark/index.ts')),
  on(waterMolecule, () => import('./water-molecule/index.ts')),
];

export const library = (): Library => new Library(shelf);
