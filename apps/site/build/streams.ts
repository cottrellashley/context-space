import type { Spot } from '@hkp/knowledge';
import { type Arrow, DISC, distance, headAt, path } from './arrows.ts';

/** How far apart the lines are, and how long one step along a line is. */
const APART = 27;
const STEP = 3;
/** How far the pull of an arrow reaches. */
const REACH = 95;
/** The pull to the right that there is everywhere, so that a line knows its way far from any arrow. */
const DRIFT = 0.22;
/** What is shorter than this is left out, and only what is longer than this has a head. */
const SHORTEST = 70;
const LONG = 150;

export interface Stream {
  readonly line: string;
  readonly head?: string;
}

/** Which way the arrows of a map together would carry something at a place, as a step of length 1. */
function pullOf(arrows: readonly Arrow[]): (at: Spot) => Spot {
  const pulls = arrows.flatMap(({ points }) =>
    points.slice(0, -1).flatMap((p, i) => {
      if (i % 2) return [];
      const q = points[Math.min(i + 2, points.length - 1)]!;
      const long = distance(p, q) || 1;
      return [
        [0.5 * (p[0] + q[0]), 0.5 * (p[1] + q[1]), (q[0] - p[0]) / long, (q[1] - p[1]) / long] as const,
      ];
    }),
  );
  return ([x, y]) => {
    let [u, v] = [DRIFT, 0];
    for (const [px, py, pu, pv] of pulls) {
      const near = Math.exp(-((x - px) ** 2 + (y - py) ** 2) / (2 * REACH ** 2));
      u += near * pu;
      v += near * pv;
    }
    const long = Math.hypot(u, v) || 1;
    return [u / long, v / long];
  };
}

/** The places that lines go through already, kept in squares so that only those close by have to be looked at. */
class Taken {
  readonly #squares = new Map<string, Spot[]>();

  add(points: readonly Spot[]): void {
    for (const point of points) {
      const key = `${Math.floor(point[0] / APART)},${Math.floor(point[1] / APART)}`;
      const square = this.#squares.get(key);
      if (square) square.push(point);
      else this.#squares.set(key, [point]);
    }
  }

  within([x, y]: Spot, far: number): boolean {
    const [column, row] = [Math.floor(x / APART), Math.floor(y / APART)];
    for (let i = column - 1; i <= column + 1; i++) {
      for (let j = row - 1; j <= row + 1; j++) {
        for (const [a, b] of this.#squares.get(`${i},${j}`) ?? [])
          if ((a - x) ** 2 + (b - y) ** 2 < far * far) return true;
      }
    }
    return false;
  }
}

/** Cut a line where it would run under a disc. */
function clearOf(discs: readonly Spot[], line: readonly Spot[]): Spot[][] {
  const pieces: Spot[][] = [[]];
  for (const point of line) {
    if (discs.some(([x, y]) => (point[0] - x) ** 2 + (point[1] - y) ** 2 < (DISC + 7) ** 2)) pieces.push([]);
    else pieces.at(-1)!.push(point);
  }
  return pieces.filter((piece) => piece.length > 8);
}

function streamOf(points: readonly Spot[]): Stream {
  // one place in three is enough to draw it by, and the last one
  const few = points.filter((_, i) => i % 3 === 0 || i === points.length - 1);
  const line = path(few, 0);
  if (points.length * STEP <= LONG) return { line };
  const i = Math.trunc(points.length * 0.6);
  const [[x, y], before] = [points[i]!, points[i - 2]!];
  const long = distance([x, y], before) || 1;
  const [u, v] = [(x - before[0]) / long, (y - before[1]) / long];
  return { line, head: headAt([x + u * 3, y + v * 3], [u, v], 7, 2.4) };
}

/**
 * The fine lines under a map, like those on a chart of the winds. They run the way its arrows run: each arrow pulls at what is
 * near it, and a line is followed from place to place through all of the pulls together, until it leaves the sheet or comes
 * close to another.
 */
export function streamsOf(
  [width, height]: readonly [number, number],
  discs: readonly Spot[],
  arrows: readonly Arrow[],
): Stream[] {
  const pull = pullOf(arrows);
  const taken = new Taken();
  const onSheet = ([x, y]: Spot): boolean => x >= 6 && x <= width - 6 && y >= 6 && y <= height - 6;

  const follow = (start: Spot, way: 1 | -1): Spot[] => {
    const points: Spot[] = [];
    let [x, y] = start;
    for (let i = 0; i < 900; i++) {
      const [u, v] = pull([x, y]);
      const [a, b] = pull([x + way * u * STEP * 0.5, y + way * v * STEP * 0.5]);
      x += way * a * STEP;
      y += way * b * STEP;
      if (!onSheet([x, y]) || taken.within([x, y], APART * 0.55)) break;
      points.push([x, y]);
    }
    return points;
  };

  const starts: Spot[] = [[width * 0.5, height * 0.5]];
  for (let i = 0; i < Math.trunc(width / APART); i++) {
    for (let j = 0; j < Math.trunc(height / APART); j++) starts.push([APART * (i + 0.5), APART * (j + 0.5)]);
  }
  const lines: Spot[][] = [];
  for (const start of starts) {
    if (taken.within(start, APART)) continue;
    const line = [...follow(start, -1).reverse(), start, ...follow(start, 1)];
    if (line.length * STEP < SHORTEST) continue;
    taken.add(line);
    lines.push(line);
  }
  return lines.flatMap((line) => clearOf(discs, line)).map(streamOf);
}
