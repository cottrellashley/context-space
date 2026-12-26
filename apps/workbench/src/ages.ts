import { type Ago, type Tempo, tempo } from '@hkp/engine';

/** A moment that is marked on a line of time. */
export interface Mark {
  readonly at: Ago;
  readonly name: string;
  /** What to call the time from here until the next mark. If nothing is given it is the time after this one. */
  readonly after?: string;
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
  { at: 4.6e9, name: 'the Sun and Earth', after: 'the young Earth' },
  { at: 13.6e9, name: 'the first stars' },
  { at: 13.79962e9, name: 'the first atoms' },
  { at: 13.8e9, name: 'the Big Bang' },
];

/** The tempo of the whole. */
export const WHOLE: Tempo = tempo(AGES.map((age) => age.at));

/** So many steps after its mark a moment still belongs to it. */
const NEAR = 0.1;

/**
 * Which age a moment falls in, in words. Twenty million years ago is not the dinosaurs, though theirs is the last mark that
 * was passed, so further on than just after a mark it is said to be after it. Of today there is no more to say.
 */
export function sayAge(ago: Ago): string {
  if (ago < 0.5) return '';
  const age = AGES.find(({ at }) => at >= ago) ?? AGES.at(-1)!;
  if (WHOLE.stepAt(age.at) - WHOLE.stepAt(ago) < NEAR) return age.name;
  return age.after ?? `after ${age.name}`;
}
