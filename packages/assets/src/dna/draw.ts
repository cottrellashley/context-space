import { ease, type Pen, type View } from '@hkp/engine';
import { poly } from '../_shared/marks.ts';
import { rungs } from './rungs.ts';
import { APART } from './shape.ts';
import { face, line, type Stretch, sides, stretches } from './strand.ts';

const LEAN = 0.42;
/** Close to, a strand is seen to be a band, and this is how wide it is. */
const BAND = 0.05;

/** It is written from one end to the other, and the rungs reach across as the strands go by. */
export function draw(pen: Pen, { px, seconds, presence }: View): void {
  const turn = seconds * 0.7;
  const written = presence * 1.1;
  const open = ease(px, 240, 520);
  const wide = BAND * open;
  const strands = [turn, turn + APART].flatMap((at) => stretches(at, Math.min(written, 1)));
  const front = strands.filter((stretch) => stretch.front);
  const all = (some: readonly Stretch[]): void => {
    for (const stretch of some) {
      if (wide > 0) face(pen, stretch, wide);
      line(pen, stretch, wide, open);
    }
  };
  pen.at({ x: 0, y: 0, size: 1, turn: LEAN }, () => {
    all(strands.filter((stretch) => !stretch.front));
    // a margin of bare paper, so that the strand in front is seen to pass over the other one
    pen.ink(
      (to) => {
        for (const side of front.flatMap((stretch) => sides(stretch, wide))) poly(to, side, false);
      },
      { weight: 3.8, ink: pen.inks.paper, ends: 'flat' },
    );
    rungs(pen, turn, written, open);
    all(front);
  });
}
