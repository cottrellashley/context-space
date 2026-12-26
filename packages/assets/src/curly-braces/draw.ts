import type { Lettering, Pen, View } from '@hkp/engine';
import { bloom, opened } from '../_shared/coming.ts';

/** It is type, as in a book. Each of the signs is half as wide as the type is high. */
const TYPE: Lettering = { size: 0.8, face: 'body', ink: 'maths' };
const WIDE = 0.4;

/** The braces came first and open, and the sign for the empty set was put into them later. */
export function draw(pen: Pen, { presence }: View): void {
  opened(pen, 2 * presence, () => {
    pen.letters('{', -WIDE, 0, TYPE);
    pen.letters('}', WIDE, 0, TYPE);
  });
  bloom(pen, 2 * presence - 1, () => pen.letters('∅', 0, 0, TYPE));
}
