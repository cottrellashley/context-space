import { apart } from './ground.ts';
import type { Entry } from './types.ts';
import { DAY } from './when.ts';
import type { Records } from './world.ts';

/**
 * A life is mostly staying in one place, and its journeys are over in a blink. This lays the years of a record out in
 * seconds, so that the clock hurries through the quiet years and slows down for a crossing, and rests at each step.
 */
export interface Pace {
  readonly seconds: number;
  year(second: number): number;
  second(year: number): number;
}

export function paceOf(records: Records, e: Entry, rest = 0): Pace | undefined {
  const path = records.path(e);
  if (path.length < 2) return undefined;
  const slow = 1 / (e.pace ?? 1);
  const marks: [year: number, second: number][] = [[path[0]!.year, 0]];
  const steps = records.steps(e).map((s) => s.year);
  const go = (year: number, seconds: number): void => {
    const [y, s] = marks.at(-1)!;
    if (year > y) marks.push([year, s + seconds * slow]);
  };
  let i = 1;
  while (i < path.length) {
    const from = path[i - 1]!;
    let far = apart(from.at, path[i]!.at);
    let j = i;
    // one journey, however many points it is drawn with
    while (j < path.length - 1 && !(path[j]!.known && path[j]!.year > from.year)) {
      j++;
      far += apart(path[j - 1]!.at, path[j]!.at);
    }
    const to = path[j]!;
    const days = (to.year - from.year) / DAY;
    const whole = far > 2000 ? 0.45 + 0.75 * Math.log2(1 + far / 4e5) : 0.25 + 0.3 * Math.log10(1 + days);
    for (const s of steps) {
      if (s <= from.year || s > to.year) continue;
      const [y] = marks.at(-1)!;
      go(s, (whole * (s - y)) / (to.year - from.year));
      if (rest) marks.push([s + 1e-9, marks.at(-1)![1] + rest]);
    }
    const [y] = marks.at(-1)!;
    go(to.year, (whole * (to.year - y)) / Math.max(1e-9, to.year - from.year));
    i = j + 1;
  }
  const read = (v: number, a: 0 | 1, b: 0 | 1): number => {
    let k = 1;
    while (k < marks.length - 1 && marks[k]![a] < v) k++;
    const [p, q] = [marks[k - 1]!, marks[k]!];
    const u = q[a] > p[a] ? Math.max(0, Math.min(1, (v - p[a]) / (q[a] - p[a]))) : 1;
    return p[b] + (q[b] - p[b]) * u;
  };
  return { seconds: marks.at(-1)![1], year: (s) => read(s, 1, 0), second: (y) => read(y, 0, 1) };
}
