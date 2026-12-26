import { type Ago, type Tempo, tempo } from '@hkp/engine';

/** A moment that is marked on a line of time. */
export interface Mark {
  readonly at: Ago;
  readonly name: string;
}

/**
 * The ten ages, from the youngest to the oldest. One step of time in the whole Space leads from one to the next. The site
 * has the same ten on its front page, and calls them the same.
 */
export const AGES: readonly Mark[] = [
  { at: 0, name: 'today' },
  { at: 6e3, name: 'the first cities' },
  { at: 3e5, name: 'the first people' },
  { at: 1.5e8, name: 'the dinosaurs' },
  { at: 6e8, name: 'the first animals' },
  { at: 3.8e9, name: 'the first cells' },
  { at: 4.6e9, name: 'the Sun and Earth' },
  { at: 13.6e9, name: 'the first stars' },
  { at: 13.79962e9, name: 'the first atoms' },
  { at: 13.8e9, name: 'the Big Bang' },
];

/** The tempo of the whole. */
export const WHOLE: Tempo = tempo(AGES.map((age) => age.at));

/** The age a moment belongs to: the last that had begun by then. */
export const ageAt = (ago: Ago): Mark => AGES.find((age) => age.at >= ago) ?? AGES.at(-1)!;
