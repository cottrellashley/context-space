import { clamp, ease, mix, type Pen, TAU, type Trace } from '@hkp/engine';
import { armLine, BACK, FRONT, legLine } from './figure.ts';
import type { Dot } from './marks.ts';
import { ring } from './ring.ts';
import { arm, hips, leg } from './stride.ts';

export { GROUND } from './stride.ts';

const SHOULDER: Dot = [-0.002, -0.296];
/** How high the hips are in the outline of the body. */
const HIPS = -0.008;
/** How far the body leans into the walk. */
const LEAN = 0.03;
/** Up to this height in pixels it is one black shape, with no lines in it. */
const SMALL = 64;

/** One shape made of several, which lie over one another. */
const joined =
  (...shapes: readonly Trace[]): Trace =>
  (to) => {
    for (const shape of shapes) shape(to);
  };

export interface Walker {
  draw(pen: Pen): void;
  /** A line of bare paper round them, which parts them from what is behind. It comes with their size. */
  rim(pen: Pen): void;
  /** What is drawn shows only where they are. */
  within(pen: Pen, draw: () => void): void;
}

/**
 * Somebody who walks to the right, seen from the side: one black shape, one unit tall. When it is large a line of bare
 * paper parts the arm and the leg that are nearer from what is behind them.
 */
export function walker(seconds: number): Walker {
  const stride = ((((3.3 * seconds) / TAU + 0.25) % 1) + 1) % 1;
  const other = (stride + 0.5) % 1;
  const rise = hips(stride) - HIPS;
  const carried = ([x, y]: Dot): Dot => [x + LEAN * (HIPS - y), y + rise];
  const [front, back] = [FRONT.map(carried), BACK.map(carried)];
  const shoulder = carried(SHOULDER);

  /** The body is in the outline of each leg, so that both legs grow out of it. */
  const standing = (when: number): Trace => ring([...front, ...legLine(leg(when)), ...back]);
  const [near, farLeg] = [standing(stride), standing(other)];
  const [nearArm, farArm] = [other, stride].map((when) => ring(armLine(arm(shoulder, when)))) as [
    Trace,
    Trace,
  ];
  const behind = joined(farArm, farLeg, near);
  const whole = joined(behind, nearArm);

  /** The lines come up from the ground, and stop where a limb grows out of the body. */
  const line = (pen: Pen, edge: Trace, highest: number): void => {
    if (pen.px <= SMALL) return;
    const top = mix(0.5, highest, ease(pen.px, SMALL, 2 * SMALL));
    pen.within(
      (to) => to.rect(-1, top, 2, 1),
      () => pen.ink(edge, { ink: pen.inks.paper, weight: clamp(pen.px / 75, 1, 2.4) }),
    );
  };
  const armpit = shoulder[1] + 0.012;
  const groin = rise - 0.031;

  return {
    draw(pen) {
      pen.fill(joined(farArm, farLeg));
      pen.within(farArm, () => line(pen, near, armpit));
      pen.within(farLeg, () => line(pen, near, groin));
      pen.fill(near);
      pen.within(behind, () => line(pen, nearArm, armpit));
      pen.fill(nearArm);
    },
    rim: (pen) => line(pen, whole, armpit),
    within: (pen, draw) => pen.within(whole, draw),
  };
}
