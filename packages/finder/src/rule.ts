/**
 * The rule for what can be seen. Something shows as strongly as the product of these, and each goes smoothly from 0 to 1:
 *
 * - place: it is inside what the view sees
 * - time: the date is between its first and its last, or a moment is about to come or has just been
 * - width: the view is no wider than it is worth showing in, and no closer than it still means something in
 * - stretch: the clock is not about a longer time than it is worth showing in
 * - lens: it is something that the reader wants to see
 *
 * Of what is left, the things that matter in the widest view are given the room there is. What the reader has picked, and
 * everything that is tied to it, needs only the first two, so that a page can always show what it speaks of.
 *
 * It is written here once for one mark. The finder puts the same parts together for many at a time. `strength()` in the
 * records is the same rule for one record, and a test compares the two.
 */
export const ease = (u: number): number => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** How far past what is seen things fade out, as a share of it. */
export const EDGE = 1.15;
/** A moment is seen from this part of a stretch before it, and for this many stretches after it. */
export const BEFORE = 0.15;
export const AFTER = 1.5;

/** 1 inside, and 0 at the edge. Both are distances from the middle of the view, in the same measure. */
export const byPlace = (far: number, edge: number): number =>
  far >= edge ? 0 : ease((1 - far / edge) / (1 - 1 / EDGE));

/**
 * `stretch` is how long a time the view is about, in years. Something that lasts a good part of that is long enough in
 * sight by itself, so the longer it is the less it is seen before it comes and after it is gone.
 */
export function byTime(year: number, from: number, to: number, stretch: number, whole = to - from): number {
  if (year >= from && year <= to) return 1;
  const spare = Math.max(stretch * 0.02, stretch - whole);
  return year < from ? ease(1 - (from - year) / (spare * BEFORE)) : ease(1 - (year - to) / (spare * AFTER));
}

/** For a width or a stretch of time that has a limit, both as powers of 2. It is whole up to there and gone at twice that. */
export const upTo = (limit: number, view: number): number => ease(1 + limit - view);
