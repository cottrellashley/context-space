import type { Tile, Vec3 } from '@hkp/contract';
import type { Loaded, Look } from './block.ts';
import { empty } from './box.ts';
import { gapOf } from './near.ts';

/** So many things that a view does not show one by one, and why. */
export interface Hidden {
  readonly why: 'over too soon' | 'too small';
  readonly count: number;
  /** The ball and the time that they lie in. Some of them may lie outside the view. */
  readonly middle: Vec3;
  readonly radius: number;
  readonly from: number;
  readonly to: number;
}

/** What has to be known of the things in a tile. A tile of the block has it, and so has one of the engine. */
export interface Things {
  readonly count: number;
  readonly middle: Vec3;
  readonly epoch: number;
  readonly place: Float32Array;
  readonly by?: Float32Array;
  readonly radius?: Float32Array;
  readonly since: ArrayLike<number>;
  readonly until: ArrayLike<number>;
  readonly widestOf: Float32Array;
  readonly over: Float32Array;
}

export const thingsOf = ({ head: { count, middle, epoch }, columns }: Loaded): Things => ({
  ...{ count, middle, epoch, place: columns.place, since: columns.since, until: columns.until },
  ...{ widestOf: columns.widestOf, over: columns.over },
  ...(columns.by && { by: columns.by }),
  ...(columns.radius && { radius: columns.radius }),
});
export const thingsIn = ({
  count,
  middle,
  epoch,
  place,
  since,
  until,
  widestOf,
  columns: c,
}: Tile): Things => ({
  ...{ count, middle, epoch, place, since, until, widestOf, over: c.over as Float32Array },
  ...(c.by && { by: c.by as Float32Array }),
  ...(c.radius && { radius: c.radius as Float32Array }),
});

/** The ball and the time that a box takes up. One that has no end on some side fills its frame. */
export function ballOf(box: ArrayLike<number>): Pick<Hidden, 'middle' | 'radius' | 'from' | 'to'> {
  const half = (d: number): number => (box[d + 4]! - box[d]!) / 2;
  const mid = (d: number): number => (Number.isFinite(half(d)) ? box[d]! + half(d) : 0);
  return {
    ...{ middle: [mid(0), mid(1), mid(2)], radius: Math.hypot(half(0), half(1), half(2)) },
    ...{ from: box[3]!, to: box[7]! },
  };
}

/** The least number in a column. Columns never change, so each is gone through once. */
const least = new WeakMap<Float32Array, number>();
function leastOf(list: Float32Array): number {
  let v = least.get(list);
  if (v === undefined) {
    v = list.reduce((a, b) => Math.min(a, b), Infinity);
    least.set(list, v);
  }
  return v;
}

/**
 * What of a tile is in a view and is not shown. A tile comes as soon as the largest thing in it is seen, and the others
 * have to wait until the view is closer, or time goes slower.
 */
export function hiddenIn(t: Things, view: Look): readonly Hidden[] {
  if (leastOf(t.widestOf) >= view.across && leastOf(t.over) >= view.pace) return [];
  const reach = view.across * 0.75;
  const marks = [0, 0].map(() => ({ count: 0, box: empty() }));
  for (let i = 0; i < t.count; i++) {
    const quick = t.over[i]! < view.pace;
    if (!quick && t.widestOf[i]! >= view.across) continue;
    const [from, to] = [t.since[i]! + t.epoch, t.until[i]! + t.epoch];
    if (Math.abs(gapOf(from, to, view.year)) > view.stretch) continue;
    // something that moves is held by the ball round its whole way
    const [middle, half] = [
      [0, 0, 0],
      [0, 0, 0],
    ];
    for (let d = 0; d < 3; d++) {
      const [a, b] = [t.place[i * 3 + d]!, (t.by ?? t.place)[i * 3 + d]!];
      middle[d] = (a + b) / 2 + t.middle[d]!;
      half[d] = (b - a) / 2;
    }
    const radius = Math.hypot(...half) + (t.radius?.[i] ?? 0);
    if (Math.hypot(...middle.map((v, d) => v - view.at[d]!)) - radius > reach) continue;
    const mark = marks[quick ? 0 : 1]!;
    mark.count++;
    for (let d = 0; d < 4; d++) {
      mark.box[d] = Math.min(mark.box[d]!, d < 3 ? middle[d]! - radius : from);
      mark.box[d + 4] = Math.max(mark.box[d + 4]!, d < 3 ? middle[d]! + radius : to);
    }
  }
  return marks.flatMap(({ count, box }, k) =>
    count ? [{ why: k ? 'too small' : 'over too soon', count, ...ballOf(box) } as const] : [],
  );
}
