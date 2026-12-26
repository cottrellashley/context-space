/**
 * The molecules in the drop: where each of them is at a moment. There are some hundreds, drawn hugely too large. They
 * lie as far from each other as the molecules of water do, they are never at rest, and each is turned so that its two
 * hydrogens reach for a neighbour.
 *
 * Where they are follows from the seconds alone, because a part is placed by the moment and by nothing else.
 */
import { ease, once, type Placement, seeded, TAU } from '@hkp/engine';
import { ANGLE, TALL } from '../_shared/water/parts.ts';
import { depth, MIDDLE } from './shape.ts';

/** How tall a molecule is drawn, in units of the drop. In truth it would be some eighteen million times smaller. */
export const SIZE = 1 / 30;
/** From one molecule to the next: 2.8e-10 metres between their oxygens. */
export const APART = (SIZE * 2.8e-10) / TALL;

export interface Seat {
  readonly x: number;
  readonly y: number;
  readonly turn: number;
  /** The molecules that are near it, by their number. Nobody changes places, so they stay the same. */
  readonly near: readonly number[];
}

type Spot = [x: number, y: number];

/** How far a place is from the middle of the drop. */
const outOf = ([x, y]: Spot): number => Math.hypot(x, y - MIDDLE);

/** Rows, shaken, and then pushed off each other until they lie evenly but in no order. */
function scattered(): Spot[] {
  const chance = seeded(7);
  const shaken = (): number => (chance() - 0.5) * 0.6 * APART;
  // a little more room than they need, so that they can be pushed about
  const room = 1.07 * APART;
  const rows: Spot[] = [];
  for (let row = 0, y = -0.45; y < 0.5; y += room * Math.sqrt(0.75), row++) {
    for (let x = -0.4 + (row % 2) * room * 0.5; x < 0.4; x += room) {
      const spot: Spot = [x + shaken(), y + shaken()];
      if (depth(...spot) > 0.45 * APART) rows.push(spot);
    }
  }
  // whoever asks for a molecule is taken to the first of them, so that is one from the middle
  const first = rows.reduce((a, b) => (outOf(a) < outOf(b) ? a : b));
  const spots = [first, ...rows.filter((spot) => spot !== first)];
  const near = nearest(spots, 1.9);
  for (let round = 0; round < 3; round++) {
    spots.forEach((spot, i) => {
      for (const j of near[i]!) {
        const [dx, dy] = [spot[0] - spots[j]![0], spot[1] - spots[j]![1]];
        const far = Math.sqrt(dx * dx + dy * dy) || 1e-9;
        if (far > 1.1 * APART) continue;
        const push = (0.28 * (1.1 * APART - far)) / far;
        spot[0] += dx * push;
        spot[1] += dy * push;
      }
      // one that has been pushed out comes back towards the middle of the drop
      const out = 0.5 * APART - depth(...spot);
      if (out <= 0) return;
      const by = Math.min(1, out / outOf(spot));
      spot[0] -= spot[0] * by;
      spot[1] += (MIDDLE - spot[1]) * by;
    });
  }
  return spots;
}

/** For each of them, the numbers of those within so many times the usual distance. */
function nearest(spots: readonly Spot[], within: number): number[][] {
  const near: number[][] = spots.map(() => []);
  const [most, rows] = [within * APART, (within + 1) * APART];
  spots.forEach(([x, y], i) => {
    // but for the first of all they come row by row, so nothing that comes much later can be near
    for (let j = i + 1; j < spots.length && spots[j]![1] < y + rows; j++) {
      const [dx, dy] = [spots[j]![0] - x, spots[j]![1] - y];
      if (dx * dx + dy * dy > most * most) continue;
      near[i]!.push(j);
      near[j]!.push(i);
    }
  });
  return near;
}

/** Each turned so that its two hydrogens point at two neighbours, and at two that do not point back. */
function turned(spots: readonly Spot[], near: readonly (readonly number[])[]): number[] {
  const chance = seeded(3);
  const turns = spots.map(() => chance() * TAU);
  /** The way from the oxygen to the first hydrogen when the molecule stands upright. The second is `ANGLE` further. */
  const first = (Math.PI - ANGLE) / 2;
  const pointsAt = (j: number, way: number): boolean =>
    Math.cos(turns[j]! + first - way) > 0.7 || Math.cos(turns[j]! + first + ANGLE - way) > 0.7;
  const ways = spots.map(([x, y], i) =>
    near[i]!.map((j) => {
      const [dx, dy] = [spots[j]![0] - x, spots[j]![1] - y];
      return { j, way: Math.atan2(dy, dx), close: 1 - ease(Math.hypot(dx, dy) / APART, 0.9, 1.7) };
    }),
  );
  for (let round = 0; round < 3; round++) {
    for (const [i, list] of ways.entries()) {
      let most = 0;
      const free = list.map(({ j, way }) => (pointsAt(j, way + Math.PI) ? 0.3 : 1));
      list.forEach((one, a) => {
        list.forEach((other, b) => {
          // how much wider the two lie apart than the hydrogens do
          const off = ((((other.way - one.way - ANGLE) % TAU) + TAU + Math.PI) % TAU) - Math.PI;
          const much = one.close * other.close * free[a]! * free[b]! * (1 - ease(Math.abs(off), 0, 1));
          if (a !== b && much > most) [turns[i], most] = [one.way + off / 2 - first, much];
        });
      });
    }
  }
  return turns;
}

/** They are laid out when somebody first asks for them, and not when the library is read. */
export const crowd = once((): readonly Seat[] => {
  const spots = scattered();
  const near = nearest(spots, 1.7);
  const turns = turned(spots, near);
  return spots.map(([x, y], i) => ({ x, y, turn: turns[i]!, near: near[i]! }));
});

// ---------------------------------------------------------------------------------------------------------- the motion

/** Slow waves through the water. Each goes one way, has a length, and carries the molecules so far to its side. */
const WAVES = [
  { way: 0.4, long: 0.72, far: 0.016, takes: 62 },
  { way: 2.3, long: 0.55, far: 0.013, takes: 74 },
  { way: 1.3, long: 0.33, far: 0.011, takes: 41 },
  { way: 3, long: 0.24, far: 0.008, takes: 33 },
].map(({ way, long, far, takes }) => {
  const k = TAU / long;
  return { x: k * Math.cos(way), y: k * Math.sin(way), high: far / k, pace: TAU / takes };
});

/** How far a molecule shivers, each in a way of its own. */
const SHIVER = 0.035 * APART;

/** What a molecule's own motion depends on, and nothing else about it. */
const movers = once(() => {
  const chance = seeded(19);
  const h = 0.002;
  /** How free a molecule is, from nothing at the edge to 1 further in. */
  const free = (x: number, y: number): number => ease(depth(x, y), -0.02, 0.27);
  return crowd().map(({ x, y }) => ({
    x,
    y,
    free: free(x, y),
    across: (free(x + h, y) - free(x - h, y)) / (2 * h),
    down: (free(x, y + h) - free(x, y - h)) / (2 * h),
    shiver: [4 + 3 * chance(), chance() * TAU, 4 + 3 * chance(), chance() * TAU] as const,
  }));
});

/** x, y, x, y… for each of them. */
interface Places {
  readonly places: Float64Array;
  /** The same without the shiver, for asking what each is near to: that ought not to change from one blink to the next. */
  readonly calm: Float64Array;
}

const last = once(() => {
  const size = 2 * crowd().length;
  return { seconds: Number.NaN, places: new Float64Array(size), calm: new Float64Array(size) };
});

/**
 * Where they all are after so many seconds. They are carried along the lines of equal height of a surface of slow
 * waves. That way no two are carried to the same place, and none across the edge, where the surface is level.
 */
export function crowdAt(seconds: number): Places {
  const at = last();
  if (seconds === at.seconds) return at;
  at.seconds = seconds;
  movers().forEach(({ x, y, free, across, down, shiver: [a, p, b, q] }, i) => {
    let [height, dx, dy] = [0, 0, 0];
    for (const wave of WAVES) {
      const angle = wave.x * x + wave.y * y + wave.pace * seconds;
      const slope = wave.high * Math.cos(angle);
      height += wave.high * Math.sin(angle);
      dx += wave.x * slope;
      dy += wave.y * slope;
    }
    at.calm[2 * i] = x + free * dy + down * height;
    at.calm[2 * i + 1] = y - free * dx - across * height;
    at.places[2 * i] = at.calm[2 * i]! + SHIVER * Math.sin(a * seconds + p);
    at.places[2 * i + 1] = at.calm[2 * i + 1]! + SHIVER * Math.sin(b * seconds + q);
  });
  return at;
}

const turns = once(() => crowd().map(({ turn }) => [Math.cos(turn) * SIZE, Math.sin(turn) * SIZE] as const));

/** Where the middle of one of the three atoms is, in each of the molecules. */
export const atoms = (places: Float64Array, { x, y }: Placement): (readonly [x: number, y: number])[] =>
  turns().map(([c, s], i) => [places[2 * i]! + x * c - y * s, places[2 * i + 1]! + x * s + y * c]);
