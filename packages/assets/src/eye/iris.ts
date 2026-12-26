import { ease, mix, type Pen, TAU, type Trace } from '@hkp/engine';
import { nth } from '../_shared/coming.ts';
import { type Dot, disc } from '../_shared/marks.ts';

const RADIUS = 0.24;
const PUPIL = 0.44 * RADIUS;
const ROUND = Array.from({ length: 27 }, (_, i) => i);

/**
 * The threads of the iris run in from its edge. As there is room for more of them they come in between the others, one
 * here and one there.
 */
const threads =
  ([x, y]: Dot, px: number): Trace =>
  (to) => {
    const [more, most] = [ease(px, 40, 80), ease(px, 280, 640)];
    const kinds = [
      { turn: 0, much: 1, end: (i: number) => (i % 3 === 0 ? 0.48 : 0.62) },
      { turn: 0.5, much: more, end: (i: number) => (i % 3 === 1 ? 0.48 : 0.62) },
      { turn: 0.25, much: most, end: () => 0.74 },
      { turn: 0.75, much: most, end: () => 0.8 },
    ];
    for (const { turn, much, end } of kinds) {
      for (const i of ROUND) {
        const long = nth(much, (i * 11) % ROUND.length, ROUND.length, 3);
        if (long === 0) continue;
        const a = ((i + turn) / ROUND.length) * TAU;
        const [from, inner] = [0.95 * RADIUS, mix(0.95, end(i), long) * RADIUS];
        to.moveTo(x + from * Math.cos(a), y + from * Math.sin(a));
        to.lineTo(x + inner * Math.cos(a), y + inner * Math.sin(a));
      }
    }
  };

/** The coloured ring, the hole in the middle of it, and a window that shines in it. */
export function iris(pen: Pen, middle: Dot, px: number): void {
  const edge = disc(...middle, RADIUS);
  pen.wash(edge, 'mind', { shift: 0 });
  pen.ink(threads(middle, px), { weight: 0.6, ink: 'mind' });
  pen.ink(edge, { weight: 1.05, ink: 'mind' });
  pen.fill(disc(...middle, PUPIL), 'mind');
  pen.clear(disc(middle[0] - 0.26 * RADIUS, middle[1] - 0.3 * RADIUS, 0.16 * RADIUS));
}
