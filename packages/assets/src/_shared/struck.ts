import type { Ago } from '@hkp/engine';

/**
 * When a world the size of Mars struck the Earth, and the Moon was made. The studies give anything from 4,430 to 4,530 million years
 * ago, so the date is a choice. The data of the Earth and of the Moon make the same one. All that came soon after is counted from it.
 */
export const STRUCK: Ago = 4.5e9;

/** So many years after the Earth was struck. */
export const afterwards = (years: number): Ago => STRUCK - years;

/**
 * How the ring lies on the page that was thrown off then: how far it is tipped towards the reader, and how far it leans. The dust that
 * the Earth was made of lies the same way, and so does the round of the Moon, which was made of the ring.
 */
export const OPEN = 0.34;
export const LEAN = -0.5;
