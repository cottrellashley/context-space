import { clamp, ease, mix, type Pen, type Sheet } from '@hkp/engine';
import { type Dot, poly, solid } from '../_shared/marks.ts';
import { near, on, RADIUS } from './shape.ts';

/** A strand is drawn in this many pieces, because its line swells as it comes to the front. */
const PIECES = 120;
/** How many lines the tone on a band has, all along it. */
const RULED = 120;

/** A stretch of a strand that is all behind, or all in front. */
export interface Stretch {
  /** How far the strand it belongs to has turned. */
  readonly turn: number;
  readonly front: boolean;
  /** The places along it, from one piece to the next. */
  readonly along: readonly number[];
}

/** One strand as far as it is written, cut wherever it goes round to the back or comes to the front. */
export function stretches(turn: number, end: number): Stretch[] {
  const all: { turn: number; front: boolean; along: number[] }[] = [];
  for (let i = 0; i < PIECES * end; i++) {
    const [from, to] = [i / PIECES, Math.min((i + 1) / PIECES, end)];
    const front = near((from + to) / 2, turn) > 0;
    if (all.at(-1)?.front !== front) all.push({ turn, front, along: [from] });
    all.at(-1)!.along.push(to);
  }
  return all;
}

/** The upper and the lower side of a band. From further off the two are one. */
export function sides({ along, turn }: Stretch, wide: number): Dot[][] {
  const middle = along.map((u) => on(u, turn));
  if (wide === 0) return [middle];
  return [-wide / 2, wide / 2].map((by) => middle.map(([x, y]): Dot => [x, y + by]));
}

/** The line of a strand, or the edge of a band all the way round. */
export function line(pen: Pen, stretch: Stretch, wide: number, open: number): void {
  const { along, turn } = stretch;
  const thin = mix(1, 0.6, clamp(3 * open));
  const weight = (u: number): number => mix(0.75, 1.75, (near(u, turn) + 1) / 2) * thin;
  const both = sides(stretch, wide);
  for (const side of both) {
    for (let i = 1; i < side.length; i++) {
      const piece = [side[i - 1]!, side[i]!];
      pen.ink((to) => poly(to, piece, false), { weight: weight((along[i - 1]! + along[i]!) / 2) });
    }
  }
  const [upper, lower] = both;
  if (!lower) return;
  for (const i of [0, -1]) {
    pen.ink((to) => poly(to, [upper!.at(i)!, lower.at(i)!], false), { weight: weight(along.at(i)!) });
  }
}

/** The face of a band. In front that is its outer side, which has the colour, and at the back its inner side. */
export function face(pen: Pen, stretch: Stretch, wide: number): void {
  const [upper, lower] = sides(stretch, wide);
  const round = [...upper!, ...lower!.reverse()];
  solid(pen, (to) => poly(to, round), stretch.front ? 'life' : undefined, 0.01);
  pen.ink(
    (to) => {
      tone(to, stretch, wide, 0, 1);
      // twice as tall, it has twice as many
      const more = ease(pen.px, 620, 1240);
      if (more > 0) tone(to, stretch, wide, 0.5, more);
    },
    { weight: 0.5, ends: 'flat' },
  );
}

/** Lines that stand upright on a band as on a column, so that they crowd together where it turns away. */
function tone(to: Sheet, { along, turn, front }: Stretch, wide: number, from: number, much: number): void {
  for (let i = Math.ceil(along[0]! * RULED - from) + from; i < along.at(-1)! * RULED; i++) {
    const [x, y] = on(i / RULED, turn);
    const right = x / RADIUS;
    // the light is from the left: it leaves the right of the outer side dark, and the left of the inner side
    const dark = much * (front ? ease(right, 0.2, 1) : mix(1, 0.5, ease(right, -0.6, 1)));
    if (dark === 0) continue;
    to.moveTo(x, y + wide / 2);
    to.lineTo(x, y + wide * (0.5 - dark));
  }
}
