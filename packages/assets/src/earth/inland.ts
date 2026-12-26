import { Rings } from '@hkp/engine';
import type { Beside, Shores } from './coastal.ts';

/** The parts of the borders of states that lie inland. */
export interface Inland {
  readonly lines: Rings;
  /** Which of the lines each of them was a part of. */
  readonly lineOf: readonly number[];
}

/**
 * A line that comes from inland is followed to the sea if it is there within this distance, and one that only touches a coast on its
 * way is not broken by it. As an angle, and it is about 115 kilometres.
 */
const APPROACH = 0.018;
/** Where a coast is drawn otherwise in the two sources, a part of it that is shorter than this can look like a border. */
const ASTRAY = 0.026;
/** An island that does not reach further than this from its middle is not always on our maps. It is 40 kilometres. */
const SMALL = 0.0065;

/** A stretch of a line: its first corner and the one after its last, how long it is, and how much of that lies inland. */
interface Run {
  readonly near: boolean;
  readonly from: number;
  readonly to: number;
  readonly long: number;
  readonly inland: number;
}

/**
 * What is left of the borders of states when what runs along a coast is taken away, because the coast is drawn already. The borders
 * come from another source than our coasts, and where they follow the water they do not follow it quite as those do.
 */
export function inlandOf(lines: Rings, shores: Shores): Inland {
  const inland = new Rings(true);
  const lineOf: number[] = [];
  const { points, starts } = lines;
  for (let line = 0; line < lines.count; line++) {
    if (isShore(lines, line, shores.water)) continue;
    const end = starts[line + 1]!;
    const runs = joined(runsOf(lines, line, shores.sea));
    const coastal = runs.some((run) => run.near);
    // a line that is mostly inland is a border, however short the parts of it are
    const least = sum(runs, 'inland') > sum(runs, 'long') * 0.3 ? ASTRAY / 4 : ASTRAY;
    for (const { near, from, to, long, inland: much } of runs) {
      if (near || much === 0 || (coastal && (long < least || much < long * 0.4))) continue;
      // one corner more at each end, so that it reaches what it was cut from
      const first = Math.max(from - 1, starts[line]!);
      const last = Math.min(to, end - 1);
      if (last <= first) continue;
      for (let i = first; i <= last; i++) {
        inland.push(points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!);
      }
      inland.close();
      lineOf.push(line);
    }
  }
  return { lines: inland, lineOf };
}

const sum = (runs: readonly Run[], what: 'long' | 'inland'): number =>
  runs.reduce((all, run) => all + run[what], 0);

/** Whether a line only goes round an island or a lake. */
function isShore({ points, starts, caps }: Rings, line: number, water: Beside): boolean {
  const first = starts[line]!;
  const last = starts[line + 1]! - 1;
  const off = (k: 0 | 1 | 2): number => Math.abs(points[first * 3 + k]! - points[last * 3 + k]!);
  if (off(0) + off(1) + off(2) > 1e-6) return false;
  if (caps[line * 4 + 3]! < SMALL) return true;
  let wet = 0;
  for (let i = first; i <= last; i++) {
    if (water(points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!)) wet++;
  }
  return wet > (last - first + 1) * 0.6;
}

/** The stretches of a line that lie beside a coast and those that do not, one after the other. */
function runsOf({ points, starts }: Rings, line: number, beside: Beside): Run[] {
  const runs: Run[] = [];
  const first = starts[line]!;
  const end = starts[line + 1]!;
  const isNear = (i: number): boolean => beside(points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!);
  const side = (i: number): number =>
    i < first || i + 1 >= end
      ? 0
      : Math.hypot(
          points[i * 3 + 3]! - points[i * 3]!,
          points[i * 3 + 4]! - points[i * 3 + 1]!,
          points[i * 3 + 5]! - points[i * 3 + 2]!,
        );
  let from = first;
  let near = isNear(first);
  let long = 0;
  for (let i = first; i < end; i++) {
    // half of each side belongs to the corner at either end of it
    long += (side(i - 1) + side(i)) / 2;
    const next = i + 1 < end ? isNear(i + 1) : !near;
    if (next === near) continue;
    runs.push({ near, from, to: i + 1, long, inland: near ? 0 : long });
    from = i + 1;
    near = next;
    long = 0;
  }
  return runs;
}

/** Count what is only a short way along a coast as a part of what comes before it and after it. */
function joined(runs: readonly Run[]): Run[] {
  const all: Run[] = [];
  for (const run of runs) {
    const near = run.near && run.long > APPROACH;
    const last = all.at(-1);
    if (!last || near || last.near) all.push({ ...run, near });
    else {
      all[all.length - 1] = {
        near,
        from: last.from,
        to: run.to,
        long: last.long + run.long,
        inland: last.inland + run.inland,
      };
    }
  }
  return all;
}
