/** Six lines of wedges that look like writing and say nothing. */
import { type Pen, seeded, TAU } from '@hkp/engine';

export const LINES = 6;

/** One press of the reed. How far down its line it is and how long its tail is are shares of the height of the line. */
interface Wedge {
  readonly x: number;
  readonly down: number;
  readonly turn: number;
  readonly tail: number;
}

/** A wedge points down, to the right, or between the two. */
const [DOWN, RIGHT, ASLANT] = [0, -TAU / 4, -0.75];

const WRITING = ((): Wedge[][] => {
  const random = seeded(5);
  return Array.from({ length: LINES }, () => {
    const line: Wedge[] = [];
    for (let x = -0.4; x < 0.4; x += 0.075 + random() * 0.045) {
      const kind = random();
      line.push({ x, down: 0.2, turn: kind < 0.62 ? DOWN : RIGHT, tail: 0.5 });
      if (kind > 0.35) line.push({ x: x + 0.03, down: 0.36, turn: kind < 0.7 ? ASLANT : DOWN, tail: 0.34 });
    }
    return line;
  });
})();

/** A line of them, `height` tall, with its upper edge at y. It has been written as far as `end`. */
export function drawWedges(pen: Pen, line: number, y: number, height: number, end: number): void {
  for (const { x, down, turn, tail } of WRITING[line]!) {
    if (x >= end) continue;
    pen.at({ x, y: y + down * height, size: 1, turn }, () =>
      pen.fill((to) => {
        to.moveTo(-0.02, 0);
        to.lineTo(0.02, 0);
        to.lineTo(0, 0.03);
        to.closePath();
        to.rect(-0.0055, 0.02, 0.011, tail * height);
      }, 'mind'),
    );
  }
}
