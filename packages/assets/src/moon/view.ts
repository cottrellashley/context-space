import type { View } from '@hkp/engine';
import type { amounts, basins, craters, seas } from './data.ts';
import type { Held } from './pose.ts';
import type { MoonValues } from './values.ts';

/** The larger data that the Moon is drawn from. */
export interface MoonData {
  readonly [name: string]: any;
  readonly seas: typeof seas;
  readonly craters: typeof craters;
  readonly basins: typeof basins;
  readonly amounts: typeof amounts;
}

export type MoonView = View<MoonValues, Held, MoonData>;
