import { type Ago, clamp, Globe, type Hand, STEP } from '@hkp/engine';
import { homeAt } from './home.ts';
import { type Held, pose, SPIN, START } from './pose.ts';
import type { EarthValues } from './values.ts';

/** A globe to do sums with, so that the one that is being drawn is left alone. */
const globe = new Globe();

interface When {
  readonly ago: Ago;
  readonly seconds: number;
}

/** How long it takes to unroll, and how long a throw takes to lose most of its speed. In seconds. */
const UNROLLS = 1.35;
const SLOWS = 1.5;
/** Slower than this it is at rest, and it is never thrown faster than that. In radians a second. */
const REST = 0.012;
const FASTEST = 7;
/** One press of a key. */
const PUSH = 1;
const TIP = 0.14;
const STEEPEST = 1.45;

/** The same Earth, held. What it has turned by itself since the page was opened becomes its own, so it does not jump. */
const taken = (held: Held, { seconds }: When): Held => ({
  ...held,
  turn: held.free ? held.turn - seconds * SPIN : held.turn,
  speed: 0,
  free: false,
});

/**
 * Turn and tip it so that the place which was under the finger is under it again. On a globe that is seen from far away there is no
 * plain sum for that, so it is found by trying: which way does the place go for a little more turn, and for a little more tilt
 * (Levenberg, 1944). Close to the edge a place hardly moves on the page however far the globe turns, and there the globe moves as
 * if it were held in the middle.
 */
function followed(
  held: Held,
  fromX: number,
  fromY: number,
  dx: number,
  dy: number,
  { ago, seconds }: When,
): Held {
  const put = (turn: number, tilt: number): void => {
    pose(globe, { ...held, turn, tilt }, seconds, ago);
  };
  put(held.turn, held.tilt);
  const { size, round } = globe;
  const inside = round < 1 || Math.hypot(fromX, fromY) < size * 0.86;
  const place = (inside && globe.find(fromX, fromY)) || globe.find(0, 0);
  if (!place) return held;
  globe.see(place);
  const [toX, toY] = [globe.x + dx, globe.y + dy];
  let { turn, tilt } = held;
  const little = 1e-3;
  for (let i = 0; i < 3; i++) {
    put(turn, tilt);
    globe.see(place);
    const [x, y] = [globe.x, globe.y];
    const [offX, offY] = [toX - x, toY - y];
    put(turn + little, tilt);
    globe.see(place);
    const [ax, ay] = [(globe.x - x) / little, (globe.y - y) / little];
    put(turn, tilt + little);
    globe.see(place);
    const [bx, by] = [(globe.x - x) / little, (globe.y - y) / little];
    const give = 0.012 * size * size;
    const aa = ax * ax + ay * ay + give;
    const bb = bx * bx + by * by + give;
    const ab = ax * bx + ay * by;
    const a = ax * offX + ay * offY;
    const b = bx * offX + by * offY;
    const whole = aa * bb - ab * ab;
    turn += clamp((a * bb - b * ab) / whole, -0.6, 0.6);
    tilt += clamp((b * aa - a * ab) / whole, -0.6, 0.6);
  }
  return { ...held, turn, tilt: level(tilt, ago) };
}

/** Neither pole goes over the middle. */
function level(tilt: number, ago: Ago): number {
  const [, home] = homeAt(ago);
  return clamp(tilt, -STEEPEST - home, STEEPEST - home);
}

export const hand: Hand<EarthValues, Held> = {
  hint: 'Drag it to turn it. Touch it to unroll it into a map.',
  start: START,
  on(state, gesture, moment) {
    const held = taken(state, moment);
    switch (gesture.kind) {
      case 'grab':
        return held;
      case 'drag': {
        const { x, y, dx, dy } = gesture;
        return followed(held, x - dx, y - dy, dx, dy, moment);
      }
      case 'release': {
        const { x, y, vx, vy } = gesture;
        if (vx === 0 && vy === 0) return held;
        const soon = 1 / 60;
        const next = followed(held, x, y, vx * soon, vy * soon, moment);
        return { ...held, speed: clamp((next.turn - held.turn) / soon, -FASTEST, FASTEST) };
      }
      case 'tap':
        return { ...held, goal: held.goal === 1 ? 0 : 1 };
      case 'key':
        switch (gesture.key) {
          case 'left':
            return { ...held, speed: clamp(state.speed - PUSH, -FASTEST, FASTEST) };
          case 'right':
            return { ...held, speed: clamp(state.speed + PUSH, -FASTEST, FASTEST) };
          case 'up':
            return { ...held, tilt: level(held.tilt - TIP, moment.ago) };
          case 'down':
            return { ...held, tilt: level(held.tilt + TIP, moment.ago) };
          case 'enter':
            return { ...held, goal: held.goal === 1 ? 0 : 1 };
        }
    }
    return state;
  },
  step(state) {
    const { speed, flat, goal } = state;
    if (speed === 0 && flat === goal) return state;
    const left = goal - flat;
    const most = STEP / UNROLLS;
    const slower = speed * Math.exp(-STEP / SLOWS);
    return {
      ...state,
      turn: state.turn + speed * STEP,
      speed: Math.abs(slower) < REST ? 0 : slower,
      flat: Math.abs(left) <= most ? goal : flat + Math.sign(left) * most,
    };
  },
  over(state, x, y, { ago, seconds }) {
    pose(globe, state, seconds, ago);
    // a finger is not so exact that it has to be on the globe itself
    if (globe.round >= 1) return Math.hypot(x, y) < globe.size * 1.06;
    return globe.find(x * 0.95, y * 0.95) !== undefined;
  },
};
