import { contour, ease, mix, once, type Pen, type View } from '@hkp/engine';
import { type Dot, disc, flow } from '../_shared/marks.ts';

type Point = readonly [x: number, y: number, z: number];

/**
 * Where the path sets out. It takes all these digits, because from a point a little way off it would soon be another path
 * altogether. This one was looked for: it fills both wings, and after `STEPS` steps it is back within a line's width of
 * here, so that the bead can go round without a break. It is never quite back.
 */
const START: Point = [0.773735644676, -1.612183963956, 23.661266455099];
const STEPS = 6732;
/** How much time there is in a step. */
const STEP = 0.003;
/** A smooth curve through one point in so many of them cannot be told from the path. */
const EVERY = 6;

/** One path, which is drawn by a bead, and the bead goes on along it. */
export function draw(pen: Pen, { px, seconds, presence }: View): void {
  const all = path();
  // a small one is drawn with part of the path, or it would be a blot
  const drawn = Math.round(mix(0.6, 1, ease(px, 44, 90)) * presence * STEPS);
  const line = contour(px) / px;
  const so = [...fewer().slice(0, Math.ceil(drawn / EVERY)), all[drawn]!];
  pen.ink((to) => flow(to, so), { weight: 0.42, ink: 'maths' });
  bead(pen, all[drawn]!, line * (1 - ease(presence, 0.85, 0.95)));
  const at = (seconds * 180) % STEPS;
  const [a, b] = [all[Math.floor(at)]!, all[Math.floor(at) + 1]!];
  bead(pen, [mix(a[0], b[0], at % 1), mix(a[1], b[1], at % 1)], line * ease(presence, 0.92, 1));
}

function bead(pen: Pen, [x, y]: Dot, line: number): void {
  if (line === 0) return;
  const circle = disc(x, y, 2.3 * line);
  pen.clear(circle);
  pen.wash(circle, 'warm', { shift: 0 });
  pen.ink(circle, { weight: 0.9, ink: 'maths' });
}

/** Lorenz's three equations, with his own numbers. They say how fast x, y and z change at any point. */
const change = ([x, y, z]: Point): Point => [10 * (y - x), x * (28 - z) - y, x * y - (8 / 3) * z];

const moved = (from: Point, by: Point, time: number): Point => [
  from[0] + by[0] * time,
  from[1] + by[1] * time,
  from[2] + by[2] * time,
];

/** One step along the path. What it does at the start, twice in the middle and at the end of it are weighed together. */
function next(at: Point): Point {
  const a = change(at);
  const b = change(moved(at, a, STEP / 2));
  const c = change(moved(at, b, STEP / 2));
  const d = change(moved(at, c, STEP));
  const mean = (i: 0 | 1 | 2): number => (a[i] + 2 * b[i] + 2 * c[i] + d[i]) / 6;
  return moved(at, [mean(0), mean(1), mean(2)], STEP);
}

/** The path as it is seen from the front, with a little of its depth. */
const path = once((): Dot[] => {
  const dots: Dot[] = [];
  for (let i = 0, at = START; i <= STEPS; i++, at = next(at)) {
    dots.push([at[0] / 46 + at[1] / 260, 0.526 - at[2] / 48]);
  }
  return dots;
});
const fewer = once((): Dot[] => path().filter((_, i) => i % EVERY === 0));
