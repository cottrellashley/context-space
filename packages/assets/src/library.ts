import { type AnyAsset, type AnyFacts, type Entry, Library } from '@hkp/engine';
import { boat } from './boat/facts.ts';
import { book } from './book/facts.ts';
import { city } from './city/facts.ts';
import { coins } from './coins/facts.ts';
import { computerChip } from './computer-chip/facts.ts';
import { dolmen } from './dolmen/facts.ts';
import { lyre } from './lyre/facts.ts';
import { painting } from './painting/facts.ts';
import { pendulum } from './pendulum/facts.ts';
import { pendulumClock } from './pendulum-clock/facts.ts';
import { phone } from './phone/facts.ts';
import { ship } from './ship/facts.ts';
import { stone } from './stone/facts.ts';
import { tablet } from './tablet/facts.ts';
import { temple } from './temple/facts.ts';
import { tokens } from './tokens/facts.ts';
import { town } from './town/facts.ts';
import { violin } from './violin/facts.ts';

/** What an asset is comes with the library. How it looks is fetched the first time it is on a screen. */
const on = (facts: AnyFacts, load: () => Promise<{ default: AnyAsset }>): Entry => ({
  facts,
  load: async () => (await load()).default,
});

/** Every asset there is, one line each, in the order of their names. */
const shelf: readonly Entry[] = [
  on(boat, () => import('./boat/index.ts')),
  on(book, () => import('./book/index.ts')),
  on(city, () => import('./city/index.ts')),
  on(coins, () => import('./coins/index.ts')),
  on(computerChip, () => import('./computer-chip/index.ts')),
  on(dolmen, () => import('./dolmen/index.ts')),
  on(lyre, () => import('./lyre/index.ts')),
  on(painting, () => import('./painting/index.ts')),
  on(pendulum, () => import('./pendulum/index.ts')),
  on(pendulumClock, () => import('./pendulum-clock/index.ts')),
  on(phone, () => import('./phone/index.ts')),
  on(ship, () => import('./ship/index.ts')),
  on(stone, () => import('./stone/index.ts')),
  on(tablet, () => import('./tablet/index.ts')),
  on(temple, () => import('./temple/index.ts')),
  on(tokens, () => import('./tokens/index.ts')),
  on(town, () => import('./town/index.ts')),
  on(violin, () => import('./violin/index.ts')),
];

export const library = (): Library => new Library(shelf);
