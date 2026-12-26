import { clamp, ease, mix, type Pen, seeded, TAU, type Trace, type View } from '@hkp/engine';
import { box } from '../_shared/boxes.ts';
import { bloom } from '../_shared/coming.ts';
import { flow, pairs, solid } from '../_shared/marks.ts';

const EDGE = pairs([-0.46, -0.36, 0, -0.42, 0.44, -0.37, 0.5, 0, 0.46, 0.36, 0, 0.42, -0.45, 0.37, -0.5, 0]);
/** The lines of writing lie between these. */
const [TOP, FOOT] = [-0.36, 0.36];

/** One press of the stylus. Its measures are shares of the height of its line. */
interface Wedge {
  readonly line: number;
  readonly x: number;
  readonly down: number;
  readonly turn: number;
  readonly tail: number;
  /** When it is written, from 0 to 1. */
  readonly when: number;
}

/** A wedge points down, to the right, or between the two. */
const [DOWN, RIGHT, ASLANT] = [0, -TAU / 4, -0.75];

/** Six lines of signs that look like writing and say nothing. */
const LINES = 6;
const WRITING = ((): Wedge[] => {
  const random = seeded(5);
  const wedges: Wedge[] = [];
  for (let line = 0; line < LINES; line++) {
    for (let x = -0.4; x < 0.4; x += 0.075 + random() * 0.045) {
      const kind = random();
      const when = (line + (x + 0.4) / 0.8) / LINES;
      wedges.push({ line, x, down: 0.2, turn: kind < 0.62 ? DOWN : RIGHT, tail: 0.5, when });
      if (kind > 0.35) {
        wedges.push({ line, x: x + 0.03, down: 0.36, turn: kind < 0.7 ? ASLANT : DOWN, tail: 0.34, when });
      }
    }
  }
  return wedges;
})();

const edge: Trace = (to) => flow(to, EDGE, true);

export function draw(pen: Pen, { px, presence }: View): void {
  // the clay is shaped first, and then it is written on from the first line to the last
  bloom(
    pen,
    clamp(presence * 2),
    () => pen.at({ x: 0, y: 0, size: 1, turn: -0.06 }, () => tablet(pen, px, presence)),
    0.4,
  );
}

function tablet(pen: Pen, px: number, presence: number): void {
  // a small tablet has room for four lines. The others come in at the foot as it grows
  const height = (FOOT - TOP) / mix(4, LINES, ease(px, 34, 54));
  const written = ease(presence, 0.3, 1);

  solid(pen, edge, 'mind');
  pen.within(edge, () => {
    pen.ink(
      (to) => {
        for (let y = TOP + height; y < FOOT - 0.001; y += height) {
          to.moveTo(-0.47, y);
          to.lineTo(0.47, y);
        }
      },
      { weight: 0.5, ink: 'mind' },
    );
    pen.within(box(-0.5, -0.5, 1, 0.5 + FOOT), () => {
      for (const { line, x, down, turn, tail, when } of WRITING) {
        if (presence < 1 && when > written) continue;
        pen.at({ x, y: TOP + (line + down) * height, size: 1, turn }, () =>
          pen.fill((to) => {
            to.moveTo(-0.02, 0);
            to.lineTo(0.02, 0);
            to.lineTo(0, 0.03);
            to.closePath();
            to.rect(-0.0055, 0.02, 0.011, tail * height);
          }, 'mind'),
        );
      }
    });
    pen.hatch(
      (to) => {
        to.moveTo(0.5, -0.5);
        to.lineTo(0.5, 0.5);
        to.lineTo(-0.5, 0.5);
        to.lineTo(-0.44, 0.35);
        to.quadraticCurveTo(0.3, 0.42, 0.42, -0.34);
        to.closePath();
      },
      { angle: 0.8, gap: 0.032, weight: 0.5, strength: 0.7, ink: 'mind' },
    );
  });
  pen.ink(edge, { weight: 1.15, ink: 'mind' });
}
