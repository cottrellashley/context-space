import { clamp, ease, mix, type Pen, type Trace } from '@hkp/engine';
import { limb } from './limb.ts';
import { type Dot, flow, pairs } from './marks.ts';

/** From the shoulders over the chest to the seat, and up the back. */
const TRUNK = pairs([
  -0.03, -0.35, 0.02, -0.352, 0.05, -0.3, 0.062, -0.225, 0.046, -0.13, 0.048, -0.04, 0.046, 0.028, 0, 0.046,
  -0.05, 0.03, -0.058, -0.03, -0.04, -0.13, -0.054, -0.225, -0.056, -0.3,
]);
/** From the brow down the face to the chin, and up the back of the head and over it. */
const HEAD = pairs([
  0.0605, -0.453, 0.058, -0.441, 0.0715, -0.421, 0.06, -0.4125, 0.0615, -0.406, 0.0565, -0.4005, 0.0595,
  -0.3945, 0.055, -0.388, 0.0545, -0.379, 0.043, -0.371, 0.02, -0.375, -0.012, -0.382, -0.0275, -0.4, -0.033,
  -0.419, -0.0325, -0.4395, -0.0265, -0.459, -0.0155, -0.476, -0.001, -0.487, 0.0155, -0.4915, 0.0315, -0.489,
  0.0455, -0.4795, 0.0555, -0.4665,
]);
const SHOULDER: Dot = [0.004, -0.292];
const HIP: Dot = [0, 0.005];
/** Where the feet are set down. */
export const GROUND = 0.47;
/** Up to this height in pixels it is one black shape, with no lines in it. */
const SMALL = 64;

/** One shape made of several, which lie over one another. */
const joined =
  (...shapes: readonly Trace[]): Trace =>
  (to) => {
    for (const shape of shapes) shape(to);
  };

/** The far end of something that hangs from a point and leans forward by so much. */
const hung = ([x, y]: Dot, lean: number, long: number): Dot => [
  x + long * Math.sin(lean),
  y + long * Math.cos(lean),
];

function arm(turn: number, bend: number): Trace {
  const lean = 0.36 * Math.sin(turn);
  const elbow = hung(SHOULDER, lean, 0.155);
  const wrist = hung(elbow, lean + bend, 0.135);
  const fingers = hung(wrist, lean + 1.4 * bend, 0.036);
  return joined(
    limb(SHOULDER, elbow, 0.024, 0.017),
    limb(elbow, wrist, 0.017, 0.011),
    limb(wrist, fingers, 0.0115, 0.0085),
  );
}

/**
 * A leg, and how far down it reaches. It is in front of the body at a quarter of a turn, where its heel comes down. It
 * goes back straight and flat on its foot, and comes forward again bent at the knee.
 */
function leg(turn: number): { readonly shape: Trace; readonly down: number } {
  const lean = 0.4 * Math.sin(turn);
  const bend = 0.1 + 0.42 * Math.max(0, Math.cos(turn + 0.5));
  const toeUp = 0.22 * Math.max(0, Math.sin(turn + 0.25)) ** 4 - 0.75 * Math.max(0, Math.cos(turn + 1.5));
  const knee = hung(HIP, lean, 0.225);
  const heel = hung(knee, lean - bend, 0.225);
  const toe = hung(heel, Math.PI / 2 + toeUp, 0.062);
  return {
    shape: joined(
      limb(HIP, knee, 0.047, 0.031),
      limb(knee, heel, 0.031, 0.017),
      limb(heel, toe, 0.017, 0.01),
    ),
    down: Math.max(heel[1] + 0.017, toe[1] + 0.01),
  };
}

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
  const turn = 3.3 * seconds;
  const [farLeg, nearLeg] = [leg(turn), leg(turn + Math.PI)];
  const far = joined(arm(turn + Math.PI, 0.22), farLeg.shape);
  const near = joined(
    nearLeg.shape,
    (to) => flow(to, TRUNK, true),
    limb([0.002, -0.335], [0.008, -0.385], 0.024, 0.021),
    (to) => flow(to, HEAD, true),
  );
  const nearArm = arm(turn, 0.26);
  const whole = joined(far, near, nearArm);
  // their weight goes down onto each foot in turn, and one foot is always on the ground
  const down = { x: 0, y: GROUND - Math.max(farLeg.down, nearLeg.down), size: 1 };

  /** The lines come up from the ground, and stop below the shoulder, because the arm grows out of it. */
  const line = (pen: Pen, front: Trace): void => {
    if (pen.px <= SMALL) return;
    const top = mix(0.5, SHOULDER[1] + 0.012, ease(pen.px, SMALL, 2 * SMALL));
    pen.within(
      (to) => to.rect(-1, top, 2, 1),
      () => pen.ink(front, { ink: pen.inks.paper, weight: clamp(pen.px / 75, 1, 2.4) }),
    );
  };

  return {
    draw: (pen) =>
      pen.at(down, () => {
        pen.fill(far);
        pen.within(far, () => line(pen, near));
        pen.fill(near);
        pen.within(near, () => line(pen, nearArm));
        pen.fill(nearArm);
      }),
    rim: (pen) => pen.at(down, () => line(pen, whole)),
    within: (pen, draw) => pen.at(down, () => pen.within(whole, () => pen.at({ ...down, y: -down.y }, draw))),
  };
}
