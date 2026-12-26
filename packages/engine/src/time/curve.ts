import { TAU } from '../math/scalar.ts';

/** What can change: a number, or a list of numbers that keeps its length. */
export type Value = number | readonly number[];

/**
 * How a value gets from one moment to the next.
 *
 * - `smooth` slows down at each key and never overshoots one. The usual choice.
 * - `linear` keeps an even pace. For things that are measured often.
 * - `log` multiplies where `linear` adds. For sizes and amounts that cross powers of ten.
 * - `turn` is an angle in radians, and goes the short way round.
 *
 * There is no way to ask for a jump. That is a rule of the space.
 */
export type Between = 'smooth' | 'linear' | 'log' | 'turn';

export interface Key<T extends Value = number> {
  readonly at: number;
  readonly value: T;
}

/** A value for every moment. Before the first key and after the last it stays as it is there. */
export interface Curve<T extends Value = number> {
  readonly first: number;
  readonly last: number;
  at(x: number): T;
  /**
   * What it comes to over a stretch, taken as a whole. From far away a stretch is long, and the ice ages in it are one
   * grey winter. Close to it is short, and they come one by one.
   */
  over(a: number, b: number): T;
}

export const steady = <T extends Value>(value: T): Curve<T> => ({
  first: Number.NEGATIVE_INFINITY,
  last: Number.POSITIVE_INFINITY,
  at: () => value,
  over: () => value,
});

/** `rest` comes to a stop at the first key and the last. `run` passes them at the pace it had. */
type Ends = 'rest' | 'run';

export function curve<T extends Value>(
  keys: readonly Key<T>[],
  between: Between = 'smooth',
  ends: Ends = 'rest',
): Curve<T> {
  if (keys.length === 0) throw new Error('A curve needs at least one key.');
  const sorted = [...keys].sort((a, b) => a.at - b.at);
  const xs = sorted.map((k) => k.at);
  for (let i = 0; i < xs.length; i++) {
    if (!Number.isFinite(xs[i])) throw new Error(`A key is at ${xs[i]}, which is not a moment.`);
    if (i > 0 && xs[i] === xs[i - 1]) throw new Error(`Two keys are at ${xs[i]}. A value cannot jump.`);
  }
  const lead = sorted[0]!.value;
  const listed = typeof lead !== 'number';
  const width = typeof lead === 'number' ? 1 : lead.length;
  const tracks = Array.from({ length: width }, (_, c) =>
    track(
      xs,
      sorted.map((k) => {
        const list: readonly number[] =
          typeof k.value === 'number' ? [k.value] : (k.value as readonly number[]);
        if (typeof k.value !== typeof lead || list.length !== width) {
          throw new Error('Every key of a curve needs the same number of values.');
        }
        return list[c]!;
      }),
      between,
      ends,
    ),
  );
  const only = tracks[0]!;
  let near = 0;
  /** The stretch x lies in. Time mostly moves a little at a time, so it is looked for where it was last. */
  const stretch = (x: number): number => {
    const end = xs.length - 2;
    if (near <= end && x >= xs[near]! && x <= xs[near + 1]!) return near;
    let low = 0;
    let high = Math.max(end, 0);
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (xs[middle]! <= x) low = middle;
      else high = middle - 1;
    }
    near = low;
    return low;
  };
  const at = (x: number): T => {
    const i = stretch(x);
    return (listed ? tracks.map((t) => t.at(x, i)) : only.at(x, i)) as T;
  };
  return {
    first: xs[0]!,
    last: xs[xs.length - 1]!,
    at,
    over(a, b) {
      const i = stretch(a);
      const j = stretch(b);
      // too short to tell from a moment, where the sums below would lose their last figures
      const width = xs.length > 1 ? xs[i + 1]! - xs[i]! : 1;
      if (!(b - a > width * 1e-6)) return at((a + b) / 2);
      return (listed ? tracks.map((t) => t.over(a, i, b, j)) : only.over(a, i, b, j)) as T;
    },
  };
}

interface Track {
  at(x: number, i: number): number;
  over(a: number, i: number, b: number, j: number): number;
}

/** One number along the keys: a cubic whose slopes keep it from passing a key and coming back (Steffen, 1990). */
function track(xs: readonly number[], given: readonly number[], between: Between, ends: Ends): Track {
  const n = xs.length;
  const ys = [...given];
  if (ys.some((y) => !Number.isFinite(y))) throw new Error('A key has a value that is not a number.');
  if (between === 'log') {
    if (ys.some((y) => y <= 0)) throw new Error('A value that changes by "log" has to stay above nothing.');
    for (let i = 0; i < n; i++) ys[i] = Math.log(ys[i]!);
  }
  if (between === 'turn') {
    for (let i = 1; i < n; i++) ys[i] = ys[i]! - Math.round((ys[i]! - ys[i - 1]!) / TAU) * TAU;
  }
  const back = between === 'log' ? Math.exp : (y: number) => y;
  if (n === 1) {
    const value = back(ys[0]!);
    return { at: () => value, over: () => value };
  }

  const steps = xs.slice(1).map((x, i) => x - xs[i]!);
  const rises = ys.slice(1).map((y, i) => (y - ys[i]!) / steps[i]!);
  const slope = ys.map((_, i) => {
    if (i === 0) return ends === 'run' ? rises[0]! : 0;
    if (i === n - 1) return ends === 'run' ? rises[n - 2]! : 0;
    const a = rises[i - 1]!;
    const b = rises[i]!;
    if (a * b <= 0) return 0;
    const through = (a * steps[i]! + b * steps[i - 1]!) / (steps[i - 1]! + steps[i]!);
    return 2 * Math.sign(a) * Math.min(Math.abs(a), Math.abs(b), Math.abs(through) / 2);
  });
  // a straight line is the cubic whose slopes at both ends are its own
  const leaving = (i: number): number => (between === 'linear' ? rises[i]! : slope[i]!);
  const arriving = (i: number): number => (between === 'linear' ? rises[i]! : slope[i + 1]!);

  /** What has gathered under the curve from the start of stretch i to the fraction u of it. */
  const gathered = (i: number, u: number): number => {
    const h = steps[i]!;
    const u2 = u * u;
    const u3 = u2 * u;
    const u4 = u3 * u;
    return (
      h *
      ((u4 / 2 - u3 + u) * ys[i]! +
        (u4 / 4 - (2 * u3) / 3 + u2 / 2) * h * leaving(i) +
        (u3 - u4 / 2) * ys[i + 1]! +
        (u4 / 4 - u3 / 3) * h * arriving(i))
    );
  };
  const before = [0];
  for (let i = 0; i < n - 1; i++) before.push(before[i]! + gathered(i, 1));

  return {
    at(x, i) {
      if (x <= xs[0]!) return back(ys[0]!);
      if (x >= xs[n - 1]!) return back(ys[n - 1]!);
      // between two keys that are equal nothing changes, and it comes out exactly as it is
      if (ys[i] === ys[i + 1]) return back(ys[i]!);
      const h = steps[i]!;
      const u = (x - xs[i]!) / h;
      const v = 1 - u;
      return back(
        v * v * (1 + 2 * u) * ys[i]! +
          u * v * v * h * leaving(i) +
          u * u * (3 - 2 * u) * ys[i + 1]! -
          u * u * v * h * arriving(i),
      );
    },
    over(a, i, b, j) {
      if (b <= xs[0]!) return back(ys[0]!);
      if (a >= xs[n - 1]!) return back(ys[n - 1]!);
      const low = Math.max(a, xs[0]!);
      const high = Math.min(b, xs[n - 1]!);
      let sum = 0;
      if (a < xs[0]!) sum += (Math.min(b, xs[0]!) - a) * ys[0]!;
      if (b > xs[n - 1]!) sum += (b - Math.max(a, xs[n - 1]!)) * ys[n - 1]!;
      if (high > low) {
        const from = gathered(i, (low - xs[i]!) / steps[i]!);
        const to = gathered(j, (high - xs[j]!) / steps[j]!);
        sum += i === j ? to - from : before[j]! - before[i]! + to - from;
      }
      // the sums lose their last figures, and what holds all the way through has to come out exactly as it is
      let least = ys[i]!;
      let most = least;
      for (let k = i + 1; k <= j + 1; k++) {
        least = Math.min(least, ys[k]!);
        most = Math.max(most, ys[k]!);
      }
      return back(Math.min(most, Math.max(least, sum / (b - a))));
    },
  };
}
