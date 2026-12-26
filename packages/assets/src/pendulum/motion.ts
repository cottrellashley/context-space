/**
 * How it moves. These are the equations of a double pendulum: two weights on two stiff arms that weigh nothing. When
 * the second weight is nothing they are the equations of a simple one.
 */
import { STEP } from '@hkp/engine';
import type { Arms } from './arms.ts';
import { METRES } from './facts.ts';

/** Which way each arm points, in radians from straight down, and how fast it turns, in radians a second. */
export type Motion = readonly [one: number, two: number, speedOne: number, speedTwo: number];

/** Something that has hold of it, and pulls the arms to where it wants them like a spring that does not swing past. */
export interface Grip {
  readonly one: number;
  /** Left out, the second arm swings freely from the first weight. */
  readonly two?: number;
  /** How hard it pulls. The arms are there in about `4 / firm` seconds. */
  readonly firm: number;
}

/** What the Earth pulls with, in units of the drawing for every second of every second. */
const GRAVITY = 9.81 / METRES;
/** A step is taken in this many parts. With four of them no energy is lost or won that anybody could see. */
const PARTS = 4;
/** What the air takes from the speed of a weight, as a share of it every second. */
const AIR = 0.015;
/** What the joints take, however slowly they turn. It is what brings the pendulum to rest in the end. */
const JOINT = 0.005;

/** The drag of a joint that turns at some speed. It is the same at any speed, but for a joint that hardly turns. */
const drag = (speed: number): number => JOINT * Math.tanh(speed / 0.05);

/** How the angles and the speeds are changing at a moment. */
function change([one, two, v, w]: Motion, arms: Arms, free: boolean, grip?: Grip): Motion {
  const { one: a, two: b, weight: m } = arms;
  const [sin, cos] = [Math.sin(one - two), Math.cos(one - two)];
  // what would turn each arm if the other did not hold it back
  let f = -GRAVITY * (1 + m) * Math.sin(one) - m * b * w * w * sin;
  let g = -GRAVITY * Math.sin(two) + a * v * v * sin;
  if (!free) {
    f += (m * drag(w - v) - (1 + m) * drag(v)) / a;
    g -= drag(w - v) / b;
  }
  let first = (f - m * cos * g) / (a * (1 + m * sin * sin));
  let second = (g - a * cos * first) / b;
  if (!free) {
    first -= AIR * v;
    second -= AIR * w;
  }
  if (grip) {
    const { firm } = grip;
    first = firm * (firm * (grip.one - one) - 2 * v);
    second = grip.two === undefined ? (g - a * cos * first) / b : firm * (firm * (grip.two - two) - 2 * w);
  }
  return [v, w, first, second];
}

const along = (at: Motion, by: Motion, h: number): Motion => [
  at[0] + h * by[0],
  at[1] + h * by[1],
  at[2] + h * by[2],
  at[3] + h * by[3],
];

/** Where it is one step later, by the method of Runge and Kutta. `free` leaves out the air and the joints. */
export function advance(
  from: Motion,
  arms: Arms,
  { free = false, grip }: { readonly free?: boolean; readonly grip?: Grip | undefined } = {},
): Motion {
  const h = STEP / PARTS;
  let at = from;
  for (let i = 0; i < PARTS; i++) {
    const p = change(at, arms, free, grip);
    const q = change(along(at, p, h / 2), arms, free, grip);
    const r = change(along(at, q, h / 2), arms, free, grip);
    const s = change(along(at, r, h), arms, free, grip);
    at = along(along(along(along(at, p, h / 6), q, h / 3), r, h / 3), s, h / 6);
  }
  return at;
}

/** How much energy it has, more than when it hangs still. For a first weight of 1. */
export function energyOf([one, two, v, w]: Motion, { one: a, two: b, weight: m }: Arms): number {
  const speed = ((1 + m) * a * a * v * v + m * b * b * w * w) / 2 + m * a * b * v * w * Math.cos(one - two);
  return speed + GRAVITY * ((1 + m) * a * (1 - Math.cos(one)) + m * b * (1 - Math.cos(two)));
}
