/** The water that a ship or a boat lies on. */
import type { Pen } from '@hkp/engine';
import { box } from './boxes.ts';

/** One line of small waves: how low it lies, where it begins and ends, and how fast it goes by. */
export type Ripples = readonly [y: number, from: number, to: number, speed: number];

/** From one wave to the next. */
const STEP = 0.14;

/** Lines of small waves that go by to the left, so that what floats on them seems to go to the right. */
export function ripples(pen: Pen, lines: readonly Ripples[], seconds: number): void {
  for (const [y, from, to, speed] of lines) {
    // the line is a window on a longer one, so a wave goes out at its end little by little and does not blink out
    pen.within(box(from, y - 0.05, to - from, 0.1), () =>
      pen.ink(
        (line) => {
          for (let x = from - ((seconds * speed) % STEP); x < to; x += STEP) {
            line.moveTo(x, y);
            line.quadraticCurveTo(x + 0.035, y - 0.022, x + 0.07, y);
            line.quadraticCurveTo(x + 0.105, y + 0.02, x + 0.125, y);
          }
        },
        { ink: 'mind', weight: 0.7 },
      ),
    );
  }
}
