import type { View } from '@hkp/engine';
import type { borders } from './borders.ts';
import type { amounts, deserts, land, lights, sheets, shelves, today } from './data.ts';
import type { Held } from './pose.ts';
import type { EarthValues } from './values.ts';

/** The larger data that the Earth is drawn from. */
export interface EarthData {
  readonly [name: string]: any;
  readonly land: typeof land;
  readonly today: typeof today;
  readonly amounts: typeof amounts;
  readonly deserts: typeof deserts;
  readonly sheets: typeof sheets;
  readonly shelves: typeof shelves;
  readonly lights: typeof lights;
  readonly borders: typeof borders;
}

export type EarthView = View<EarthValues, Held, EarthData>;
