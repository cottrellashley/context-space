import { empty, hold, SIDES } from './box.ts';

/** One bundle of things that lie close together, and the bundles under it. */
export interface Cut {
  readonly own: Uint32Array;
  readonly under: readonly Cut[];
  /** Round its own things, and round all that is under it as well. */
  readonly box: Float64Array;
  readonly all: Float64Array;
  /** The widest view, and the longest stretch of time, that anything in it or under it is shown in. */
  readonly rank: number;
  readonly over: number;
  readonly count: number;
}

export interface Lot {
  readonly boxes: Float64Array;
  readonly rank: Float32Array;
  readonly over: Float32Array;
}

/** Views are told apart by a quarter of a doubling. Closer than that they count as the same. */
const step = (rank: number): number => (rank > 0 ? Math.floor(Math.log2(rank) * 4) : -Infinity);

/**
 * Cuts any number of things into bundles of no more than `size`. What is shown in the widest views comes first, so a view
 * from far away needs only the first few bundles however many there are. What is left is cut in two, across the side that
 * is longest beside the views in which these things are seen, and so on.
 *
 * With `whole`, things that show up at the same distance stay in the same step of the way down. Otherwise one county
 * would be coloured in long before the next.
 */
export function cut(lot: Lot, size: number, whole = true): Cut {
  const n = lot.rank.length;
  const ids = new Uint32Array(n);
  for (let i = 0; i < n; i++) ids[i] = i;
  ids.sort((a, b) => lot.rank[b]! - lot.rank[a]! || a - b);
  return split(lot, ids, size, whole);
}

function split(lot: Lot, ids: Uint32Array, size: number, whole: boolean): Cut {
  // `ids` always come with the widest view first
  let take = Math.min(size, ids.length);
  if (whole && take < ids.length) {
    const next = step(lot.rank[ids[take]!]!);
    while (take > 0 && step(lot.rank[ids[take - 1]!]!) === next) take--;
  }
  const coarse = take > 1 && !fine(lot, ids.subarray(0, take));
  if (coarse) take = 0;
  const own = ids.slice(0, take);
  const box = empty();
  for (const i of own) hold(box, 0, lot.boxes, i);
  const under: Cut[] = [];
  if (take < ids.length) {
    const rest = ids.subarray(take);
    const [side, middle] = longest(lot, rest, coarse);
    const mid = (i: number): number => centre(lot.boxes, i, side);
    const low: number[] = [];
    const high: number[] = [];
    let even = false;
    for (const i of rest) {
      const m = mid(i);
      // what lies exactly on the cut goes to both sides in turn, or many things at one spot could never be cut. The first
      // goes up, because there is always something below it or a second one.
      (m < middle || (m === middle && even) ? low : high).push(i);
      if (m === middle) even = !even;
    }
    for (const part of [low, high])
      if (part.length) under.push(split(lot, Uint32Array.from(part), size, whole));
  }
  const all = box.slice();
  let [rank, over, count] = [0, 0, own.length];
  for (const i of own) {
    rank = Math.max(rank, lot.rank[i]!);
    over = Math.max(over, lot.over[i]!);
  }
  for (const u of under) {
    hold(all, 0, u.all, 0);
    rank = Math.max(rank, u.rank);
    over = Math.max(over, u.over);
    count += u.count;
  }
  return { own, under, box, all, rank, over, count };
}

/**
 * Times in a bundle are counted in seconds from a day in its middle, in numbers of sixteen figures. Whole days are always
 * exact in that, and hours are not when a bundle is long. So the first minutes of all cannot be in the same bundle as we.
 */
function fine(lot: Lot, own: Uint32Array): boolean {
  let [first, last, over] = [Infinity, -Infinity, Infinity];
  for (const i of own) {
    const [a, b] = [lot.boxes[i * SIDES + 3]!, lot.boxes[i * SIDES + 7]!];
    for (const t of [a, b]) {
      if (!Number.isFinite(t)) continue;
      first = Math.min(first, t);
      last = Math.max(last, t);
    }
    over = Math.min(over, Math.max(lot.over[i]!, Number.isFinite(b - a) ? (b - a) / 100 : 0));
  }
  // rounding moves an hour by up to a part in 2 ** 53 of the whole, which is then less than a hundredth of what can be seen
  return !(last - first > over * 2 ** 46);
}

const FAR = 1e30;
function centre(boxes: Float64Array, i: number, d: number): number {
  const a = Math.max(-FAR, boxes[i * SIDES + d]!);
  const b = Math.min(FAR, boxes[i * SIDES + 4 + d]!);
  // what has no end counts by the end that it has
  if (a === -FAR) return b === FAR ? 0 : b;
  return b === FAR ? a : (a + b) / 2;
}

/** Which side to cut, and where. It looks at no more than a few hundred of them. */
function longest(lot: Lot, ids: Uint32Array, inTime: boolean): readonly [side: number, middle: number] {
  const every = Math.max(1, Math.floor(ids.length / 511));
  const some: number[] = [];
  for (let k = 0; k < ids.length; k += every) some.push(ids[k]!);
  const typical = (of: Float32Array): number => {
    const v = some.map((i) => of[i]!).sort((a, b) => a - b);
    return Math.min(FAR, Math.max(1e-30, v[v.length >> 1]!));
  };
  const view = [typical(lot.rank), typical(lot.over)] as const;
  let best: [number, number, number] = [-1, 0, 0];
  for (let d = inTime ? 3 : 0; d < 4; d++) {
    const v = some.map((i) => centre(lot.boxes, i, d)).sort((a, b) => a - b);
    // the outermost few do not decide it
    const wide = v[Math.floor(v.length * 0.98)]! - v[Math.floor(v.length * 0.02)]!;
    const by = wide / (d < 3 ? view[0] : view[1]);
    if (by > best[0]) best = [by, d, v[v.length >> 1]!];
  }
  return [best[1], best[2]];
}
