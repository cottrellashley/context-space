/**
 * What was on the first tablets: in every box a picture of something that was counted, and marks that say how many
 * there were. Which of them stand here, and how many, is made up.
 */
import { type Pen, TAU, type Trace } from '@hkp/engine';
import { type Dot, disc, flow, pairs, poly } from '../_shared/marks.ts';

/** Lines through points, one after another. A crooked one goes from point to point, and a round one through them. */
const crooked = (...lines: number[][]): Trace => lined(lines, (to, line) => poly(to, line, false));
const round = (...lines: number[][]): Trace => lined(lines, flow);
const lined =
  (lines: number[][], line: (to: Parameters<Trace>[0], points: Dot[]) => void): Trace =>
  (to) => {
    for (const points of lines) line(to, pairs(points));
  };
const both =
  (...traces: Trace[]): Trace =>
  (to) => {
    for (const trace of traces) trace(to);
  };

/** Each is drawn in units of its own height, with its middle at 0, 0. */
const PICTURES = {
  barley: crooked(
    [0, 0.5, 0, -0.5],
    [-0.2, -0.34, 0, -0.18, 0.2, -0.34],
    [-0.2, -0.14, 0, 0.02, 0.2, -0.14],
    [-0.2, 0.06, 0, 0.22, 0.2, 0.06],
  ),
  fish: both(
    round([0.56, -0.24, 0.3, -0.03, -0.1, -0.22, -0.52, 0, -0.1, 0.22, 0.3, 0.03, 0.56, 0.24]),
    crooked([0.56, -0.24, 0.46, 0, 0.56, 0.24]),
  ),
  ox: both(
    crooked([-0.24, -0.08, 0.24, -0.08, 0, 0.46, -0.24, -0.08]),
    round([-0.24, -0.08, -0.41, -0.2, -0.36, -0.42], [0.24, -0.08, 0.41, -0.2, 0.36, -0.42]),
  ),
  jar: both(
    round(
      [-0.14, -0.5, -0.11, -0.28, -0.28, -0.04, -0.17, 0.28, 0, 0.5],
      [0.14, -0.5, 0.11, -0.28, 0.28, -0.04, 0.17, 0.28, 0, 0.5],
    ),
    crooked([-0.2, -0.5, 0.2, -0.5]),
  ),
  sheep: both(disc(0, 0, 0.36), crooked([-0.36, 0, 0.36, 0], [0, -0.36, 0, 0.36])),
  bowl: crooked([-0.46, -0.24, 0.46, -0.24, 0.22, 0.3, -0.22, 0.3, -0.46, -0.24]),
} as const;

/** The boxes, row by row: what is in each, and how many of it. */
const BOXES: readonly (readonly (readonly [what: keyof typeof PICTURES, many: number])[])[] = [
  [
    ['barley', 3],
    ['fish', 5],
    ['jar', 2],
  ],
  [
    ['sheep', 4],
    ['bowl', 2],
    ['ox', 1],
  ],
  [
    ['jar', 3],
    ['barley', 6],
    ['fish', 1],
  ],
];
export const COLUMNS = 3;
export const COUNT = BOXES.length * COLUMNS;

/**
 * A row of boxes, `height` tall, with its upper edge at y. `wide` is from one side of the tablet to the other, and
 * `much` says how much of the i-th box of all has been drawn.
 */
export function drawPictures(
  pen: Pen,
  row: number,
  y: number,
  wide: number,
  height: number,
  much: (i: number) => number,
): void {
  BOXES[row]!.forEach(([what, many], column) => {
    const size = much(row * COLUMNS + column);
    if (size <= 0) return;
    const middle = ((column + 0.5) / COLUMNS - 0.5) * wide;
    pen.at({ x: middle + 0.045, y: y + height / 2, size: 0.7 * height * size }, () =>
      pen.ink(PICTURES[what], { weight: 0.9, ink: 'mind' }),
    );
    // one mark for each, three to a column
    pen.fill((to) => {
      for (let i = 0; i < many; i++) {
        const x = middle - 0.115 + 0.04 * Math.floor(i / 3);
        const down = y + height * (0.24 + 0.26 * (i % 3));
        to.moveTo(x + 0.0135 * size, down);
        to.ellipse(x, down, 0.0135 * size, 0.018 * size, 0, 0, TAU);
      }
    }, 'mind');
  });
}
