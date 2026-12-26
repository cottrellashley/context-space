import { ease, type Pen, type View } from '@hkp/engine';
import { roundBox } from '../_shared/boxes.ts';
import { nearer } from '../_shared/coming.ts';
import { drawScreen } from './screen.ts';

/** Half the width of the phone, and how thick its edge is. It is one unit tall. */
const [HALF, EDGE] = [0.245, 0.024];
const CORNER = 0.082;

export function draw(pen: Pen, { seconds, presence }: View): void {
  // it comes up into the hand, and lights
  nearer(
    pen,
    presence,
    () => {
      pen.fill(roundBox(-HALF, -0.5, 2 * HALF, 1, CORNER), 'mind');
      const glass = roundBox(EDGE - HALF, EDGE - 0.5, 2 * (HALF - EDGE), 1 - 2 * EDGE, CORNER - EDGE);
      pen.clear(glass);
      pen.within(glass, () => drawScreen(pen, seconds, ease(presence, 0.45, 0.95)));
      pen.fill(roundBox(-0.055, -0.4496, 0.11, 0.026, 0.013), 'mind');
    },
    0,
    0.3,
  );
}
