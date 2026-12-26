import { clamp, ease, mix, type Pen, type Sheet, TAU, type View } from '@hkp/engine';
import { bounce, slow } from '../_shared/coming.ts';
import { type Dot, poly } from '../_shared/marks.ts';

/** To the right, towards us, and up. */
type Point = readonly [right: number, towards: number, up: number];

/** How far we look down on the table, in radians. */
const ABOVE = 0.467;
const [SIN, COS] = [Math.sin(ABOVE), Math.cos(ABOVE)];

interface Die {
  /** The middle of its foot. */
  readonly at: Dot;
  /** How long a side of it is. The one in front is a little nearer to us. */
  readonly side: number;
  /** How it is turned on the table. */
  readonly turn: number;
  /** What it shows above, on the left and on the right. Each makes seven with the number on the side across from it. */
  readonly shows: readonly [above: number, left: number, right: number];
  /** Where it is thrown to first, before it rolls to its place. */
  readonly from: Dot;
  /** From how high it falls. */
  readonly high: number;
}
const DICE: readonly Die[] = [
  { at: [0.248, 0.065], side: 0.43, turn: 0.908, shows: [3, 5, 1], from: [0.12, 0.42], high: 0.06 },
  { at: [-0.168, 0.392], side: 0.47, turn: 0.628, shows: [6, 2, 4], from: [-0.08, 0.36], high: 0.16 },
];

/** Where the spots of each number are on a face that is 1 by 1. */
const SPOTS: Readonly<Record<number, readonly Dot[]>> = {
  1: [[0.5, 0.5]],
  2: [
    [0.27, 0.27],
    [0.73, 0.73],
  ],
  3: [
    [0.25, 0.75],
    [0.5, 0.5],
    [0.75, 0.25],
  ],
  4: [
    [0.27, 0.27],
    [0.27, 0.73],
    [0.73, 0.27],
    [0.73, 0.73],
  ],
  5: [
    [0.25, 0.25],
    [0.25, 0.75],
    [0.5, 0.5],
    [0.75, 0.25],
    [0.75, 0.75],
  ],
  6: [
    [0.27, 0.22],
    [0.27, 0.5],
    [0.27, 0.78],
    [0.73, 0.22],
    [0.73, 0.5],
    [0.73, 0.78],
  ],
};
const SPOT = 0.09;

/** They are thrown, the one behind first, and each rolls until it lies still. */
export function draw(pen: Pen, { presence }: View): void {
  DICE.forEach((die, i) => {
    const much = clamp(presence * 1.2 - 0.2 * i);
    if (much > 0) thrown(pen, die, much);
  });
}

function thrown(pen: Pen, { at, side, turn, shows, from, high }: Die, much: number): void {
  const still = slow(much);
  const size = side * slow(much * 4);
  const across = (direction: number): Point =>
    rolled([Math.cos(direction), Math.sin(direction), 0], 0.4 + turn, -5.5 * (1 - still));
  const [u, v] = [across(turn), across(turn + TAU / 4)];
  const w = rolled([0, 0, 1], 0.4 + turn, -5.5 * (1 - still));
  // a die on its edge or on its corner stands higher than one that lies flat
  const middle = (size * (Math.abs(u[2]) + Math.abs(v[2]) + Math.abs(w[2]))) / 2 + high * (1 - bounce(much));
  const [x, y] = [mix(from[0], at[0], still), mix(from[1], at[1], still)];
  const seen = ([right, towards, up]: Point): Dot => [x + right, y + towards * SIN - (middle + up) * COS];

  const down: Point = [-w[0], -w[1], -w[2]];
  const faces = [
    { looks: w, a: u, b: v, number: shows[0] },
    { looks: v, a: u, b: down, number: shows[1] },
    { looks: u, a: v, b: down, number: shows[2] },
  ];
  for (const { looks, a, b, number } of faces) {
    for (const way of [1, -1]) {
      if (way * (looks[1] * COS + looks[2] * SIN) <= 0) continue;
      const on = (s: number, t: number): Dot => {
        const point = (i: 0 | 1 | 2): number =>
          size * ((way * looks[i]) / 2 + (s - 0.5) * a[i] + (t - 0.5) * b[i]);
        return seen([point(0), point(1), point(2)]);
      };
      face(pen, on, way > 0 ? number : 7 - number, way * looks[0], way * looks[2]);
    }
  }
}

/** One side of a die. The light comes from above on the left. */
function face(pen: Pen, on: (s: number, t: number) => Dot, number: number, right: number, up: number): void {
  const shape = (to: Sheet): void => poly(to, [on(0, 0), on(1, 0), on(1, 1), on(0, 1)]);
  pen.clear(shape);
  pen.wash(shape, 'maths', { shift: 0, strength: 1 - ease(up, 0.4, 1) });
  const shaded = ease(right, 0.1, 0.6);
  if (shaded > 0) pen.hatch(shape, { angle: 1.1, gap: 0.036, weight: 0.42 * shaded, ink: 'maths' });
  pen.ink(shape, { weight: 1.05, ink: 'maths' });
  pen.fill((to) => {
    for (const [s, t] of SPOTS[number]!) {
      const round = Array.from({ length: 24 }, (_, i): Dot => {
        const angle = (i / 24) * TAU;
        return on(s + SPOT * Math.cos(angle), t + SPOT * Math.sin(angle));
      });
      poly(to, round);
    }
  }, 'maths');
}

/** A direction, turned about a line that lies on the table. */
function rolled([right, towards, up]: Point, line: number, angle: number): Point {
  const [i, j] = [Math.cos(line), Math.sin(line)];
  const along = right * i + towards * j;
  const across = towards * i - right * j;
  const [turned, risen] = [
    across * Math.cos(angle) - up * Math.sin(angle),
    across * Math.sin(angle) + up * Math.cos(angle),
  ];
  return [along * i - turned * j, along * j + turned * i, risen];
}
