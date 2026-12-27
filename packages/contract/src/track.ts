/**
 * Numbers that change through time. A track is one number, or keys: moments and the value at each. It is the plainest
 * way to say how a thing changes, and needs no code.
 */
import { type Moment, type MomentText, moment, sinceBang, yearOf } from './moment.ts';

export type Track = number | Keys;

export interface Keys {
  /** Moments in order, each with its value. Before the first and after the last the value stays. */
  readonly keys: readonly (readonly [MomentText, number])[];
  /**
   * How to go from one key to the next. `smooth` rounds the corners and never goes beyond a key. `straight` is a line.
   * `step` holds a value until the next key. `ratio` is a straight line in powers, for sizes that grow many times over.
   */
  readonly between?: 'smooth' | 'straight' | 'step' | 'ratio';
  /** Count time from the Bang in powers of ten. For the first moments, where each step is ten times the last. */
  readonly powers?: boolean;
}

export type Reader = (m: Moment) => number;

/** Makes a track ready to be asked. Asking is quick, and it can be asked for any moment in any order. */
export const reader = (track: Track): Reader => {
  if (typeof track === 'number') return () => track;
  const way = track.between ?? 'smooth';
  const clock = track.powers ? (m: Moment) => Math.log10(Math.max(1e-60, sinceBang(m))) : yearOf;
  const xs = track.keys.map(([m]) => clock(moment(m)));
  const ys = track.keys.map(([, v]) => (way === 'ratio' ? Math.log(v) : v));
  const n = xs.length;
  if (!n) throw new Error('A track needs at least one key.');
  for (let i = 1; i < n; i++) {
    if (!(xs[i]! > xs[i - 1]!))
      throw new Error(`The keys of a track have to be in order of time: key ${i + 1}.`);
  }
  const slopes = way === 'smooth' ? gentle(xs, ys) : [];
  return (m) => {
    const x = clock(m);
    if (x <= xs[0]!) return out(ys[0]!);
    if (x >= xs[n - 1]!) return out(ys[n - 1]!);
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (xs[mid]! <= x) lo = mid;
      else hi = mid;
    }
    const [y0, y1] = [ys[lo]!, ys[hi]!];
    if (way === 'step') return out(y0);
    const h = xs[hi]! - xs[lo]!;
    const t = (x - xs[lo]!) / h;
    if (way !== 'smooth') return out(y0 + (y1 - y0) * t);
    const [u, tt] = [1 - t, t * t];
    return (
      (1 + 2 * t) * u * u * y0 +
      t * u * u * h * slopes[lo]! +
      tt * (3 - 2 * t) * y1 -
      tt * u * h * slopes[hi]!
    );
  };

  function out(y: number): number {
    return way === 'ratio' ? Math.exp(y) : y;
  }
};

/** Slopes at the keys that keep the curve between them (Fritsch and Carlson, 1980). */
const gentle = (xs: readonly number[], ys: readonly number[]): number[] => {
  const n = xs.length;
  const d = Array.from({ length: n - 1 }, (_, i) => (ys[i + 1]! - ys[i]!) / (xs[i + 1]! - xs[i]!));
  return xs.map((_, i) => {
    // level at both ends, because beyond them the value stays
    if (i === 0 || i === n - 1) return 0;
    const [a, b] = [d[i - 1]!, d[i]!];
    if (a * b <= 0) return 0;
    const [ha, hb] = [xs[i]! - xs[i - 1]!, xs[i + 1]! - xs[i]!];
    const [w1, w2] = [2 * hb + ha, hb + 2 * ha];
    return (w1 + w2) / (w1 / a + w2 / b);
  });
};

/** The value of a track at one moment. To ask many times, make a `reader` once. */
export const valueAt = (track: Track, m: Moment): number => reader(track)(m);
