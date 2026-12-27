import { SIDE } from './cells.ts';
import { TILE } from './sown.ts';

/**
 * How something comes in as one gets closer, so that nothing pops up. Far off a few trees stand for the forest. They are
 * drawn at a least size, like the trees on an old map. Closer by, more come in between them, and when each is as large as it
 * looks, all of them are there.
 */
const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** How strongly something is there, from 0 to 1, by its rank, how far off it is in metres, and how large a pixel looks. */
export const shown = (rank: number, far: number, fine: number, radius = 6.371e6): number =>
  ease(Math.log2((SIDE * radius) / (TILE * far * fine)) - rank + 1);
/** How large it is drawn, in metres: as large as it is, and no smaller than so many pixels. */
export const drawn = (high: number, far: number, fine: number, least = 13): number =>
  Math.hypot(high, least * far * fine);
/** How much of its height it has at a date, and 0 before it came and after it went. */
export const grown = (year: number, from: number, to: number, grows = 0): number =>
  year < from || year > to ? 0 : grows ? 1 - (1 - Math.min(1, (year - from) / grows)) ** 2 : 1;

/** The first two for a shader. */
export const SHOWN = `
float shown(float rank, float far, float fine) {
  return smoothstep(0., 1., log2(${((SIDE * 6.371e6) / TILE).toFixed(1)} / (far * fine)) - rank + 1.);
}
float drawn(float high, float far, float fine, float least) { return length(vec2(high, least * far * fine)); }
`;
