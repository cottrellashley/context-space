import type { View } from '@hkp/engine';
import type { amounts, deserts, land, sheets, shelves, today } from './data.ts';
import type { EarthValues } from './facts.ts';
import type { Held } from './pose.ts';

/** The larger data that the Earth is drawn from. */
export interface EarthData {
  readonly [name: string]: any;
  readonly land: typeof land;
  readonly today: typeof today;
  readonly amounts: typeof amounts;
  readonly deserts: typeof deserts;
  readonly sheets: typeof sheets;
  readonly shelves: typeof shelves;
}

export type EarthView = View<EarthValues, Held, EarthData>;
