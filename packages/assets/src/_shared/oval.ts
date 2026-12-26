import { TAU, type Trace } from '@hkp/engine';

/** An oval, as a trace of its own that can follow others in one path. */
export const oval =
  (x: number, y: number, rx: number, ry: number, turn = 0): Trace =>
  (to) => {
    to.moveTo(x + rx * Math.cos(turn), y + rx * Math.sin(turn));
    to.ellipse(x, y, rx, ry, turn, 0, TAU);
  };
