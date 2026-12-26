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
}

export const steady = <T extends Value>(value: T): Curve<T> => ({
  first: Number.NEGATIVE_INFINITY,
  last: Number.POSITIVE_INFINITY,
  at: () => value,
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
    let high = end;
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (xs[middle]! <= x) low = middle;
      else high = middle - 1;
    }
    near = low;
    return low;
  };
  return {
    first: xs[0]!,
    last: xs[xs.length - 1]!,
    at(x) {
      const i = stretch(x);
      return (listed ? tracks.map((t) => t(x, i)) : only(x, i)) as T;
    },
  };
}

/** One number along the keys: a cubic whose slopes are chosen so that it never passes a key and comes back (Steffen, 1990). */
function track(
  xs: readonly number[],
  given: readonly number[],
  between: Between,
  ends: Ends,
): (x: number, i: number) => number {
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
  if (n === 1) return () => back(ys[0]!);

  const steps = xs.slice(1).map((x, i) => x - xs[i]!);
  const rises = ys.slice(1).map((y, i) => (y - ys[i]!) / steps[i]!);
  const slopes = ys.map((_, i) => {
    if (i === 0) return ends === 'run' ? rises[0]! : 0;
    if (i === n - 1) return ends === 'run' ? rises[n - 2]! : 0;
    const a = rises[i - 1]!;
    const b = rises[i]!;
    if (a * b <= 0) return 0;
    const through = (a * steps[i]! + b * steps[i - 1]!) / (steps[i - 1]! + steps[i]!);
    return 2 * Math.sign(a) * Math.min(Math.abs(a), Math.abs(b), Math.abs(through) / 2);
  });

  return (x, i) => {
    if (x <= xs[0]!) return back(ys[0]!);
    if (x >= xs[n - 1]!) return back(ys[n - 1]!);
    const h = steps[i]!;
    const u = (x - xs[i]!) / h;
    const y0 = ys[i]!;
    const y1 = ys[i + 1]!;
    if (between === 'linear') return y0 + (y1 - y0) * u;
    const v = 1 - u;
    return back(
      v * v * (1 + 2 * u) * y0 +
        u * v * v * h * slopes[i]! +
        u * u * (3 - 2 * u) * y1 -
        u * u * v * h * slopes[i + 1]!,
    );
  };
}
