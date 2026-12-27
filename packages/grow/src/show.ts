import { SIDE } from './cells.ts';
import { KNOWN, RIVERS } from './ground.ts';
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
/**
 * From how far off something of rank 0 begins to be seen, in metres. Of the next rank it is half as far, and so on. What is
 * further off need not be sent to be drawn.
 */
export const seenFrom = (fine: number, radius = 6.371e6): number =>
  ((SIDE * radius) / (TILE * fine)) * 2 ** 0.917;
/** How large it is drawn, in metres: as large as it is, and no smaller than so many pixels. */
export const drawn = (high: number, far: number, fine: number, least = 13): number =>
  Math.hypot(high, least * far * fine);
/** How much of its height it has at a date, and 0 before it came and after it went. */
export const grown = (year: number, from: number, to: number, grows = 0): number =>
  year < from || year > to ? 0 : grows ? 1 - (1 - Math.min(1, (year - from) / grows)) ** 2 : 1;

/** A great river comes in as half its width gets from the first to the second of these shares of a pixel. */
const [FAINT, PLAIN] = [0.1, 0.35];
/**
 * How much of a sort of river is drawn where a pixel is so many metres wide. Brooks would make far land one grey. But those of
 * the sorts that can be known are there from as far off as the net has them.
 */
export const flows = (sort: number, pixel: number, half: number = RIVERS[sort]!.wide / 2): number =>
  Math.max(
    ease((Math.log2(RIVERS[sort]!.apart / pixel) - 4.3) / 1.6),
    sort < KNOWN ? ease((half / pixel - FAINT) / (PLAIN - FAINT)) : 0,
  );

/**
 * How much of a spot is river, from 0 to 1, for a shader. It takes what a tile has in `aside` and `half`, and how many metres
 * a pixel is wide there. A river that is finer than a pixel is still drawn as a line, as on a map.
 */
export const RIVERED = `
float rivered(vec4 aside, vec4 half_, float pixel) {
  vec4 strong = smoothstep(0., 1., (log2(vec4(${RIVERS.map((r) => r.apart.toFixed(1)).join(', ')}) / pixel) - 4.3) / 1.6);
  strong.xy = max(strong.xy, smoothstep(${FAINT.toFixed(2)}, ${PLAIN.toFixed(2)}, half_.xy / pixel));
  strong *= step(.01, half_);
  vec4 bank = abs(aside) - max(half_, vec4(.55 * pixel)), wet = strong * smoothstep(.5 * pixel, -.5 * pixel, bank);
  return max(max(wet.x, wet.y), max(wet.z, wet.w));
}
`;

/** The first two for a shader. */
export const SHOWN = `
float shown(float rank, float far, float fine) {
  return smoothstep(0., 1., log2(${((SIDE * 6.371e6) / TILE).toFixed(1)} / (far * fine)) - rank + 1.);
}
float drawn(float high, float far, float fine, float least) { return length(vec2(high, least * far * fine)); }
`;
