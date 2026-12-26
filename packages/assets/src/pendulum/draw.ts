import { clamp, ease, mix, type Pen, type Sheet, TAU, type View } from '@hkp/engine';
import { nth, past as over } from '../_shared/coming.ts';
import { disc, shade } from '../_shared/marks.ts';
import { type Arms, armsAt, placesOf } from './arms.ts';
import type { pendulum } from './facts.ts';
import type { Motion } from './motion.ts';
import { aheadOf } from './start.ts';
import { DRAWN, GONE, LEAVES, MEMORY, type Swing, waiting } from './swing.ts';

export function draw(pen: Pen, view: View<typeof pendulum.values, Swing | null>): void {
  const { second } = view.now;
  const is = view.hand ?? waiting(second, DRAWN);
  const { twin } = is;
  // first what it hangs from, then the arms are let down, then come the weights, and last where they will go
  const coming = (i: number): number => nth(view.presence, i, 4, 1.5);
  const full = armsAt(second);
  const arms = { ...full, one: full.one * coming(1), two: full.two * coming(1) };
  // small on the screen, the weights are what is left of it, and its path would be a smudge
  const [room, bold] = [ease(view.px, 34, 80), mix(1.8, 1, ease(view.px, 20, 90))];
  const faint = twin ? 0.5 * (1 - ease(twin.parted, LEAVES, GONE)) : 0;

  if (is.doing === 'waits') ahead(pen, full, second, 0, (is.since / DRAWN) * coming(3), room);
  if (is.doing === 'swings') ahead(pen, full, second, is.since, coming(3), room);
  if (twin) trail(pen, arms, [...twin.past, ...twin.at.slice(0, 2)], faint);
  // what is lifted leaves its path behind, and the path goes twice as fast
  if (is.doing === 'lifted') trail(pen, arms, is.past, 1.5, 2 * is.since);
  else trail(pen, arms, [...is.past, ...is.at.slice(0, 2)], 1.5 * coming(2));
  if (twin) outline(pen, arms, twin.at, faint);
  support(pen, arms, second, coming(0));
  figure(pen, arms, is.at, over(coming(2)) * bold, is.finger?.on);
}

/** The path of the lower weight: heavy where it is now, and thinner the longer ago it was there. */
function trail(pen: Pen, arms: Arms, past: readonly number[], weight: number, since = 0): void {
  const points: number[] = [];
  for (let i = 0; i < past.length; i += 2) points.push(...placesOf(arms, past[i]!, past[i + 1]!).slice(2));
  const line = smooth(points, 3);
  const last = (line.length >> 1) - 1;
  pen.swell(line, (i) => weight * clamp(1 - (((last - i) / 3) * 2 + since) / MEMORY));
}

/** The points of a smooth curve through others, so many for each. */
function smooth(points: readonly number[], many: number): number[] {
  const n = points.length >> 1;
  if (n === 0) return [];
  const at = (i: number, c: 0 | 1): number => points[2 * clamp(i, 0, n - 1) + c]!;
  const line: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    for (let k = 0; k < many; k++) {
      const u = k / many;
      for (const c of [0, 1] as const) {
        const [p, q, r, s] = [at(i - 1, c), at(i, c), at(i + 1, c), at(i + 2, c)];
        line.push(q + (u / 2) * (r - p + u * (2 * p - 5 * q + 4 * r - s + u * (3 * (q - r) + s - p))));
      }
    }
  }
  line.push(at(n - 1, 0), at(n - 1, 1));
  return line;
}

/** The path it will take, a dot for each step of time, and the path of the one a hair's breadth away. */
function ahead(pen: Pen, arms: Arms, second: number, from: number, shown: number, much: number): void {
  const { path, twin, length } = aheadOf(second);
  const steps = (path.length >> 1) - 1;
  const end = steps * clamp(shown);
  // where the dots would run together every other one is left out, and then every other one of the rest
  const apart = (pen.px * length) / steps;
  const size = (i: number): number => (i % 8 === 0 ? 1 : ease(apart * (i & -i), 3.4, 4.2));
  const dots = (points: readonly number[], radius: number) => (to: Sheet) => {
    for (let i = Math.ceil(from); i <= end; i++) {
      const r = (much * radius * size(i) * mix(1.25, 0.95, i / steps)) / pen.px;
      if (r > 0) disc(points[2 * i]!, points[2 * i + 1]!, r)(to);
    }
  };
  pen.fill(dots(twin, 0.75));
  pen.fill(dots(path, 1));
  const there = much * ease(shown, 0.9, 1) * mix(arms.big, arms.small, ease(second, 0, 0.3));
  if (from < steps && there > 0.004) {
    for (const [points, weight] of [
      [twin, 0.5],
      [path, 0.9],
    ] as const) {
      const place = disc(points[2 * steps]!, points[2 * steps + 1]!, there);
      pen.clear(place);
      pen.ink(place, { weight });
    }
  }
}

/** The pendulum that is a hair's breadth away, in outline. */
function outline(pen: Pen, arms: Arms, [one, two]: Motion, weight: number): void {
  if (weight <= 0) return;
  const [x1, y1, x2, y2] = placesOf(arms, one, two);
  pen.ink(
    (to) => {
      to.moveTo(0, arms.pivot);
      to.lineTo(x1, y1);
      to.lineTo(x2, y2);
    },
    { weight },
  );
  for (const [x, y, r] of [
    [x1, y1, arms.big],
    [x2, y2, arms.small],
  ] as const) {
    pen.clear(disc(x, y, r));
    pen.ink(disc(x, y, r), { weight });
  }
}

/** What it hangs from: a beam to begin with, and only a pin once there are two arms, which can turn right round it. */
function support(pen: Pen, { pivot }: Arms, second: number, much: number): void {
  const wide = mix(0.17, 0.018, ease(second, 0, 0.28)) * much;
  const high = 0.05 * (1 - ease(second, 0.18, 0.36)) * much;
  if (high < 0.002) return;
  const [left, right, top] = [-wide, wide, pivot - high];
  pen.hatch((to) => to.rect(left, top, right - left, high), { angle: -0.9, gap: 0.018, weight: 0.5 });
  pen.ink(
    (to) => {
      to.moveTo(left, pivot);
      to.lineTo(right, pivot);
    },
    { weight: 1.2 },
  );
}

function figure(pen: Pen, arms: Arms, [one, two]: Motion, much: number, held?: 1 | 2): void {
  const [x1, y1, x2, y2] = placesOf(arms, one, two);
  pen.ink(
    (to) => {
      to.moveTo(0, arms.pivot);
      to.lineTo(x1, y1);
      to.lineTo(x2, y2);
    },
    { weight: 1.5 },
  );
  const pin = disc(0, arms.pivot, 0.018);
  pen.clear(pin);
  pen.ink(pin);
  pen.fill(disc(0, arms.pivot, 0.005));
  ball(pen, x2, y2, arms.small * much, held === 2);
  ball(pen, x1, y1, arms.big * much, held === 1);
}

function ball(pen: Pen, x: number, y: number, radius: number, held: boolean): void {
  if (radius <= 1e-3) return;
  const round = (to: Sheet) => to.arc(0, 0, 1, 0, TAU);
  pen.at({ x, y, size: radius }, () => {
    pen.clear(round);
    pen.wash(round, held ? pen.inks.hi : 'matter', { shift: 0.12 });
    pen.within(round, () => pen.hatch(shade(-0.32, -0.36, 1.06), { angle: 0.8, gap: 0.16, weight: 0.5 }));
    pen.ink(round, { weight: 1.1 });
  });
}
