import { clamp, contour, ease, mix, type Pen, type Sheet, TAU, type View } from '@hkp/engine';
import { type Dot, disc, flow } from '../_shared/marks.ts';

/** Where the particle sets out, and where it arrives. */
const START: Dot = [-1.26, 0.27];
const END: Dot = [1.26, -0.27];
/** Which way a path swings out from the straight one. */
const ASIDE: Dot = [0.21, 0.98];

/** One of the ways to get there. */
interface Path {
  /** How far to the side it swings. 0 is hardly at all, and -1 and 1 are the outermost. */
  readonly swing: number;
  /** No two wind in quite the same way. */
  readonly number: number;
}

const PATHS = Array.from({ length: 43 }, (_, i): Path => ({ swing: i / 21 - 1, number: i }));
/** A few that are heavier than the rest, so that they can be followed. */
const FOLLOWED = Array.from({ length: 8 }, (_, i): Path => {
  const even = (i - 3.5) / 4;
  return { swing: 0.97 * Math.sign(even) * Math.abs(even) ** 0.86, number: 100 + 3 * i };
});

/** Paths near the straight one add up, and the farther out they are the more they cancel, so the lighter the ink. */
const BANDS = [
  { beyond: 0.72, ink: 'rule', weight: 0.36 },
  { beyond: 0.42, ink: 'muted', weight: 0.4 },
  { beyond: 0.18, ink: 'ink2', weight: 0.44 },
  { beyond: -1, ink: 'ink', weight: 0.48 },
] as const;
const bandOf = ({ swing }: Path) => BANDS.find(({ beyond }) => Math.abs(swing) > beyond);
/**
 * A small drawing has no room for them all. Every fourth path comes in first as it gets larger, then every other one,
 * and then the rest, each lot between two of these heights in pixels.
 */
const ROOM = [
  [16, 30],
  [28, 50],
  [46, 78],
] as const;
const lotOf = ({ number }: Path) => ROOM[number % 4 === 0 ? 0 : number % 2 === 0 ? 1 : 2];
const BUNDLES = BANDS.flatMap((band) =>
  ROOM.map((room) => ({
    ...band,
    room,
    paths: PATHS.filter((path) => bandOf(path) === band && lotOf(path) === room),
  })),
);

export function draw(pen: Pen, view: View): void {
  const { px, seconds, presence } = view;
  const line = contour(px) / px;

  for (const { paths, room, ink, weight } of BUNDLES) {
    const there = ease(px, ...room);
    if (there === 0) continue;
    pen.ink(
      (to) => {
        for (const path of paths) trace(to, path, seconds, drawn(path, presence));
      },
      { ink, weight: weight * there },
    );
  }
  FOLLOWED.forEach((path, i) => {
    const there = i % 2 ? ease(px, 12, 26) : 1;
    if (there > 0) pen.ink((to) => trace(to, path, seconds, drawn(path, presence)), { weight: 0.92 * there });
  });
  const straight = ease(presence, 0, 0.7);
  pen.ink(
    (to) => {
      to.moveTo(...START);
      to.lineTo(mix(START[0], END[0], straight), mix(START[1], END[1], straight));
    },
    { weight: 1.75 },
  );

  drawParticle(pen, view, line);
  pen.fill(disc(...START, 3.1 * line * ease(presence, 0, 0.12)));
  pen.fill(disc(...END, 3.1 * line * ease(presence, 0.86, 1)));
}

/**
 * It goes every way at once. They all set out together, and they all arrive together. Each has a hand that turns as it
 * goes, and turns more the longer the way. When they arrive, the hands of those that went nearly straight agree.
 */
function drawParticle(pen: Pen, { px, seconds, presence }: View, line: number): void {
  const along = (0.3 + seconds * 0.075) % 1;
  const radius = Math.max(1.9 * line, 0.017);
  const hand = ease(px, 210, 300);
  FOLLOWED.forEach((path, i) => {
    // no larger than there is room for: small near the ends, and only every other one in a small drawing
    const room = clamp(2 * Math.sin(Math.PI * along)) * (i % 2 ? ease(px, 40, 80) : ease(px, 14, 20));
    const size = room * clamp((drawn(path, presence) - along) / 0.04);
    if (size === 0) return;
    const [x, y] = place(path, along, seconds);
    pen.clear(disc(x, y, (radius + 0.6 * line) * size));
    pen.ink(disc(x, y, radius * size), { weight: 0.95 });
    if (hand === 0) return;
    const angle = 3 * action(path, along, seconds);
    pen.ink(
      (to) => {
        to.moveTo(x, y);
        to.lineTo(x + radius * size * hand * Math.sin(angle), y - radius * size * hand * Math.cos(angle));
      },
      { weight: 0.8 },
    );
  });
}

/** What the hands go by. It grows with the square of the speed, so going round costs more than going straight. */
function action(path: Path, along: number, seconds: number): number {
  const steps = 12;
  const points = Array.from({ length: steps + 1 }, (_, i) => place(path, (along * i) / steps, seconds));
  let sum = 0;
  for (let i = 1; i <= steps; i++) {
    const [a, b] = [points[i - 1]!, points[i]!];
    sum += (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
  }
  return (sum * steps) / along;
}

/** How much of a path has come. The straight one is ahead of the others. */
function drawn({ swing }: Path, presence: number): number {
  const late = 0.22 * Math.abs(swing);
  return ease(presence, late, 0.78 + late);
}

/** Where a path is when it is so far along, from 0 to 1. They wind slowly, all the time. */
function place({ swing, number }: Path, along: number, seconds: number): Dot {
  const out =
    Math.sin(Math.PI * along) *
    (0.6 * Math.sign(swing) * Math.abs(swing) ** 1.3 +
      0.06 * Math.sin(TAU * along + number * 1.3 + seconds * 0.42) +
      0.036 * Math.sin(3 * Math.PI * along - number * 2.1 - seconds * 0.3));
  return [mix(START[0], END[0], along) + ASIDE[0] * out, mix(START[1], END[1], along) + ASIDE[1] * out];
}

function trace(to: Sheet, path: Path, seconds: number, length: number): void {
  const points = 18;
  if (length > 0)
    flow(
      to,
      Array.from({ length: points }, (_, i) => place(path, (length * i) / (points - 1), seconds)),
    );
}
