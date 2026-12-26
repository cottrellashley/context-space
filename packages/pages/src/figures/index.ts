import type { Figure } from '../types.ts';

/** Each picture is fetched when the page that has it is opened. */
export const figures: Readonly<Record<string, () => Promise<() => Figure>>> = {
  stars: async () => (await import('./stars.ts')).stars,
  land: async () => (await import('./land.ts')).land,
  buildup: async () => (await import('./buildup.ts')).buildup,
  kite: async () => (await import('./kite.ts')).kite,
};
