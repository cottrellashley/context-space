import { clamp } from '../math/scalar.ts';
import type { Ago } from './ago.ts';
import { curve } from './curve.ts';

/**
 * How fast time passes under the reader's hand.
 *
 * Time is moved in steps, and one step goes from one stop to the next. From the whole universe the stops are the ten
 * ages, and a step can be four billion years. Close to, over Europe, they are centuries.
 */
export interface Tempo {
  /** The moments a step leads to, from the youngest to the oldest. */
  readonly stops: readonly Ago[];
  /** The youngest moment and the oldest that it reaches. */
  readonly first: Ago;
  readonly last: Ago;
  /** How many steps back from the first stop a moment is. Always grows with age, so it can be turned round. */
  stepAt(ago: Ago): number;
  agoAt(step: number): Ago;
}

export function tempo(stops: readonly Ago[]): Tempo {
  if (stops.length < 2) throw new Error('A tempo needs at least two stops.');
  for (let i = 0; i < stops.length; i++) {
    if (!(stops[i]! >= 0) || (i > 0 && stops[i]! <= stops[i - 1]!)) {
      throw new Error('The stops of a tempo go from the youngest to the oldest.');
    }
  }
  const first = stops[0]!;
  const last = stops[stops.length - 1]!;
  // Between two stops time runs by powers of ten, from a little before the first. How little is read off the first
  // three: stops at even distances are run through evenly, and the ten ages start at about a century.
  const one = stops[1]! - first;
  const two = (stops[2] ?? first + 2 * one) - first;
  const start = two > 2.001 * one ? (one * one) / (two - 2 * one) : 1000 * (last - first);
  const depth = (ago: Ago): number => Math.log1p((ago - first) / start);
  const line = curve(
    stops.map((ago, i) => ({ at: depth(ago), value: i })),
    'smooth',
    'run',
  );
  const stepAt = (ago: Ago): number => line.at(depth(clamp(ago, first, last)));
  return { stops, first, last, stepAt, agoAt: (step) => invert(stepAt, first, last, step) };
}

/**
 * Two tempos at once: `outer` far away, `inner` close to, and in between a share of each. `share` is how far in the
 * reader is, from 0 to 1. Where `inner` has nothing to say, before its first stop or after its last, `outer` goes on.
 */
export function blend(outer: Tempo, inner: Tempo | undefined, share: number): Tempo {
  if (!inner || share <= 0) return outer;
  const u = clamp(share);
  const young = inner.first;
  const old = inner.last;
  const beyond = (ago: Ago): number => {
    if (ago < young) return outer.stepAt(ago) - outer.stepAt(young);
    if (ago > old) return outer.stepAt(ago) - outer.stepAt(old);
    return 0;
  };
  const stepAt = (ago: Ago): number => (1 - u) * outer.stepAt(ago) + u * (inner.stepAt(ago) + beyond(ago));
  const { first, last } = outer;
  return {
    get stops() {
      if (u <= 0.5) return outer.stops;
      const { stops } = outer;
      return [...stops.filter((s) => s < young), ...inner.stops, ...stops.filter((s) => s > old)];
    },
    first,
    last,
    stepAt,
    agoAt: (step) => invert(stepAt, first, last, step),
  };
}

/** The moment at which something that always grows reaches a mark. Halving until there is nothing left to halve. */
function invert(grows: (ago: Ago) => number, first: Ago, last: Ago, mark: number): Ago {
  if (mark <= grows(first)) return first;
  if (mark >= grows(last)) return last;
  let low = first;
  let high = last;
  for (let i = 0; i < 200; i++) {
    // by powers of ten while the two are far apart, and evenly once they are close
    const middle = high > 4 * low + 4 ? Math.sqrt((low + 1) * (high + 1)) - 1 : (low + high) / 2;
    if (middle <= low || middle >= high) break;
    if (grows(middle) < mark) low = middle;
    else high = middle;
  }
  return Math.abs(grows(low) - mark) <= Math.abs(grows(high) - mark) ? low : high;
}
