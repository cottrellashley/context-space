import type { Piece, Tint } from '@hkp/solid';
import type { Seen } from '../level.ts';
import { roll } from '../levels/chance.ts';

/** What a form is told about the things that it draws. Sizes are in units of one of them. */
export interface Its {
  readonly id: string;
  readonly seed: number;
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
/** The same form in one of several colours, which is one and the same all the way down through one living thing. */
export const oneOf =
  <T>(tints: readonly T[], form: (tint: T, n: number) => Form): Form =>
  (its) => {
    const n = Math.floor(roll(its.seed, 77, 5) * tints.length);
    return form(tints[n]!, n)(its);
  };
