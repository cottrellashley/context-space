import { contour, ease, type Pen, type View } from '@hkp/engine';
import { about, past } from '../_shared/coming.ts';
import { type Dot, poly } from '../_shared/marks.ts';

/** How wide a stroke is, in units, for this is type and it is as heavy as it is large. A small one is never finer than a pixel. */
const STROKE = 0.0288;

interface Letter {
  readonly strokes: readonly (readonly Dot[])[];
  readonly middle: Dot;
}
/** It says there is. It was an E, for existence. */
const THERE_IS: Letter = {
  strokes: [
    [
      [0.1554, -0.2695],
      [0.4452, -0.2695],
      [0.4452, 0.2016],
      [0.1554, 0.2016],
    ],
    [
      [0.165, -0.0336],
      [0.4452, -0.0336],
    ],
  ],
  middle: [0.3003, -0.034],
};
/** It says for all. It was an A. */
const FOR_ALL: Letter = {
  strokes: [
    [
      [-0.385, -0.27],
      [-0.2, 0.217],
      [-0.014, -0.27],
    ],
    [
      [-0.3184, -0.0945],
      [-0.0812, -0.0945],
    ],
  ],
  middle: [-0.2, -0.0265],
};

/** The E came first and was turned round, and the A came 38 years later and was turned over. */
export function draw(pen: Pen, { px, presence }: View): void {
  const weight = (Math.max(STROKE, 1 / px) * px) / contour(px);
  letter(pen, THERE_IS, weight, past(ease(presence, 0, 0.2)), [2 * ease(presence, 0.15, 0.5) - 1, 1]);
  letter(pen, FOR_ALL, weight, past(ease(presence, 0.5, 0.7)), [1, 2 * ease(presence, 0.65, 1) - 1]);
}

function letter(
  pen: Pen,
  { strokes, middle: [x, y] }: Letter,
  weight: number,
  size: number,
  [across, down]: Dot,
): void {
  about(pen, x, y, size, () =>
    pen.at({ x, y, size: 1 }, () =>
      pen.stretch(across, down, () =>
        pen.ink(
          (to) => {
            for (const stroke of strokes) {
              poly(
                to,
                stroke.map(([a, b]): Dot => [a - x, b - y]),
                false,
              );
            }
          },
          { weight, ink: 'maths' },
        ),
      ),
    ),
  );
}
