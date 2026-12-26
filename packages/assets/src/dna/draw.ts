import { clamp, mix, type Pen, type Sheet, TAU, type View } from '@hkp/engine';
import type { Dot } from '../_shared/marks.ts';

const LENGTH = 1.06;
const RADIUS = 0.15;
const LEAN = 0.42;
/** How often it goes round from one end to the other. */
const TURNS = 1.55;
/** From one rung to the next, along it. There are ten and a half to a turn. */
const RUNG = 1 / (10.5 * TURNS);
/** From one strand round to the other. It is less than half a turn, so its grooves are wide and narrow in turn. */
const APART = 2.5;
/** A strand is drawn in this many pieces, because its line swells as it comes to the front. */
const PIECES = 72;

interface Piece {
  readonly from: Dot;
  readonly to: Dot;
  /** From -1 at the back to 1 in front. */
  readonly near: number;
}

/** A place on a strand, u of the way along. */
const on = (u: number, turn: number): Dot => [RADIUS * Math.sin(u * TAU * TURNS + turn), (u - 0.5) * LENGTH];

function strand(turn: number, end: number): Piece[] {
  const pieces: Piece[] = [];
  for (let i = 0; i < PIECES * end; i++) {
    const [u, v] = [i / PIECES, Math.min((i + 1) / PIECES, end)];
    // on the way down it goes from right to left in front: a right-handed screw, which is what DNA is
    const near = -Math.cos(((u + v) / 2) * TAU * TURNS + turn);
    pieces.push({ from: on(u, turn), to: on(v, turn), near });
  }
  return pieces;
}

function trace(to: Sheet, { from, to: end }: Piece): void {
  to.moveTo(...from);
  to.lineTo(...end);
}

function ink(pen: Pen, pieces: readonly Piece[]): void {
  for (const piece of pieces) {
    pen.ink((to) => trace(to, piece), { weight: mix(0.75, 1.75, (piece.near + 1) / 2) });
  }
}

/** It is written from one end to the other, and the rungs reach across as the strands go by. */
export function draw(pen: Pen, { seconds, presence }: View): void {
  const turn = seconds * 0.7;
  const written = presence * 1.1;
  const pieces = [0, APART].flatMap((other) => strand(turn + other, Math.min(written, 1)));
  const front = pieces.filter((piece) => piece.near > 0);
  pen.at({ x: 0, y: 0, size: 1, turn: LEAN }, () => {
    ink(
      pen,
      pieces.filter((piece) => piece.near <= 0),
    );
    // a margin of bare paper, so that the strand in front is seen to pass over the other one
    pen.ink(
      (to) => {
        for (const piece of front) trace(to, piece);
      },
      { weight: 3.8, ink: pen.inks.paper, ends: 'flat' },
    );
    pen.ink(
      (to) => {
        for (let u = 0.04; u < Math.min(written, 0.98); u += RUNG) {
          const [a, b] = [on(u, turn), on(u, turn + APART)];
          to.moveTo(...a);
          to.lineTo(mix(a[0], b[0], clamp((written - u) / 0.1)), a[1]);
        }
      },
      { weight: 0.7 },
    );
    ink(pen, front);
  });
}
