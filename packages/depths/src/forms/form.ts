import type { Piece, Tint } from '@hkp/solid';
import type { Seen } from '../level.ts';
import { roll } from '../levels/chance.ts';

export type Hue = `#${string}`;
/** What a form is told about the things that it draws. Sizes are in units of one of them. */
export interface Its {
  readonly id: string;
  readonly seed: number;
  /** The colour that the whole thing had from outside, if the reader comes from there. */
  readonly hue?: Hue;
  /** How large the next thing down is, against this one. */
  readonly next: number;
}
/** How many things of one kind are drawn. It is begun once, and then asked at every frame. */
export type Form = (its: Its) => (seen: Seen) => readonly Piece[];

/** The colours of a thing, and how often each of them comes. */
export type Tints = readonly (readonly [tint: Tint, share: number])[];

/** One of them by chance. */
export function chosen(tints: Tints, share: number): number {
  let left = share * tints.reduce((sum, [, much]) => sum + much, 0);
  for (let i = 0; i < tints.length; i++) {
    left -= tints[i]![1];
    if (left < 0) return i;
  }
  return tints.length - 1;
}
/** Several forms at once, such as a body and what is strewn in it. */
export const together =
  (...forms: readonly Form[]): Form =>
  (its) => {
    // shapes are kept by their name, so each form has names of its own
    const all = forms.map((f, k) => f({ ...its, id: `${its.id}/${k}` }));
    return (seen) => all.flatMap((f) => f(seen));
  };
/** One colour, or some that belong together. What is seen from outside is the middle one of these. */
type Row = Hue | readonly Hue[];
const mainOf = (row: Row): Hue => (typeof row === 'string' ? row : row[(row.length - 1) >> 1]!);
const partsOf = (hue: Hue): number[] => [1, 3, 5].map((i) => Number.parseInt(hue.slice(i, i + 2), 16));
/** A colour that is as far from `to` as `hue` is from `from`. */
function moved(hue: Hue, from: Hue, to: Hue): Hue {
  const [a, b] = [partsOf(from), partsOf(to)];
  const own = partsOf(hue).map((v, i) => Math.min(255, Math.max(0, v + b[i]! - a[i]!)));
  return `#${own.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
/**
 * The same form in one of several colours, which is one and the same all the way down through one living thing. It is chosen by
 * chance, unless the thing has been seen from outside: then it goes on in the colour that it had there.
 */
export const oneOf =
  <T extends Row>(tints: readonly T[], form: (tint: T, n: number) => Form): Form =>
  (its) => {
    const { hue } = its;
    if (!hue) {
      const n = Math.floor(roll(its.seed, 77, 5) * tints.length);
      return form(tints[n]!, n)(its);
    }
    const off = tints.map((row) => Math.hypot(...partsOf(mainOf(row)).map((v, i) => v - partsOf(hue)[i]!)));
    const n = off.indexOf(Math.min(...off));
    const row: Row = tints[n]!;
    const main = mainOf(row);
    const own = typeof row === 'string' ? hue : row.map((c) => moved(c, main, hue));
    return form(own as Row as T, n)(its);
  };
