import { chord, x, y, z } from './ball.ts';
import { away, type Box, nothing } from './box.ts';
import type { Table } from './mark.ts';

/** How many marks go on one sheet. More make fewer files to fetch, and each of them larger. */
export const FULL = 512;
/** Endless dates have to be numbers while the marks are sorted. */
const LONG = 1e11;
const SAMPLE = 192;

/** A sheet holds the marks that matter most in its part of the world. The rest of them are on the sheets under it. */
export interface Cut {
  readonly parent: number;
  readonly own: Int32Array;
}

/**
 * Cuts any number of marks into sheets. The first sheet holds the ones that matter most in all the world and at all times.
 * The rest are parted by place and by time into up to eight, and each of those is cut in the same way. So whoever looks
 * at a wide view needs the first few sheets, and whoever comes closer needs a few more, however many there are in all.
 */
export function cut(t: Table, full = FULL): Cut[] {
  const order = new Int32Array(t.count).map((_, i) => i);
  order.sort((a, b) => t.across[b]! - t.across[a]! || a - b);
  const axes = lay(t);
  const sheets: Cut[] = [];
  let row: { parent: number; ids: Int32Array }[] = t.count ? [{ parent: -1, ids: order }] : [];
  while (row.length) {
    const next: typeof row = [];
    for (const { parent, ids } of row) {
      const me = sheets.push({ parent, own: ids.slice(0, full) }) - 1;
      let parts = ids.length > full ? [ids.subarray(full)] : [];
      for (let k = 0; k < 3; k++) {
        parts = parts.flatMap((p) => (p.length > full ? halve(t, axes, p) : [p]));
      }
      for (const p of parts) next.push({ parent: me, ids: p });
    }
    row = next;
  }
  return sheets;
}

/** What marks can be parted by: the three directions of the ball, the middle of their time and the length of it. */
function lay(t: Table): Float64Array[] {
  const axes = [0, 1, 2, 3, 4].map(() => new Float64Array(t.count));
  for (let i = 0; i < t.count; i++) {
    const [lonA, latA, lonB, latB] = [t.at[i * 4]!, t.at[i * 4 + 1]!, t.at[i * 4 + 2]!, t.at[i * 4 + 3]!];
    axes[0]![i] = (x(lonA, latA) + x(lonB, latB)) / 2;
    axes[1]![i] = (y(lonA, latA) + y(lonB, latB)) / 2;
    axes[2]![i] = (z(latA) + z(latB)) / 2;
    const [from, to] = [Math.max(-LONG, t.from[i]!), Math.min(LONG, t.to[i]!)];
    axes[3]![i] = (from + to) / 2;
    axes[4]![i] = Math.log(to - from + 1e-4);
  }
  return axes;
}

/**
 * Parts marks in two, by whichever of the five leaves the fewest views that need both halves. The views it tries are the
 * ones that the marks themselves ask for: each at its own place and date, and as wide as it is worth showing in.
 */
function halve(t: Table, axes: readonly Float64Array[], ids: Int32Array): Int32Array[] {
  const step = Math.max(1, Math.floor(ids.length / SAMPLE));
  const some: number[] = [];
  for (let k = step >> 1; k < ids.length && some.length < SAMPLE; k += step) some.push(ids[k]!);
  let best: { by: Float64Array; at: number; cost: number } | undefined;
  for (const by of axes) {
    const values = some.map((i) => by[i]!).sort((a, b) => a - b);
    let at = values[values.length >> 1]!;
    // the lower half is what is less than the middle one, so the middle one must not also be the least
    if (at === values[0]) at = values.find((v) => v > at) ?? at;
    if (at === values[0]) continue;
    const [low, high] = [nothing(), nothing()];
    let below = 0;
    for (const i of some) {
      if (by[i]! < at) below++;
      include(by[i]! < at ? low : high, axes, i);
    }
    const share = below / some.length;
    let cost = 0;
    for (const i of some) {
      cost += (meets(t, axes, low, i) ? share : 0) + (meets(t, axes, high, i) ? 1 - share : 0);
    }
    if (!best || cost < best.cost) best = { by, at, cost };
  }
  if (!best) return [ids.slice(0, ids.length >> 1), ids.slice(ids.length >> 1)];
  const { by, at } = best;
  const low = ids.filter((i) => by[i]! < at);
  return [low, ids.filter((i) => by[i]! >= at)];
}

/** A box round the middles of marks is enough to choose by, and quicker than one round their whole ways. */
function include(b: Box, axes: readonly Float64Array[], i: number): void {
  for (let k = 0; k < 3; k++) {
    b[k * 2] = Math.min(b[k * 2]!, axes[k]![i]!);
    b[k * 2 + 1] = Math.max(b[k * 2 + 1]!, axes[k]![i]!);
  }
  const half = Math.exp(axes[4]![i]!) / 2;
  b[6] = Math.min(b[6]!, axes[3]![i]! - half);
  b[7] = Math.max(b[7]!, axes[3]![i]! + half);
}

function meets(t: Table, axes: readonly Float64Array[], b: Box, i: number): boolean {
  const window = 2 ** t.over[i]! / 50;
  const [mid, reach] = [axes[3]![i]!, chord(2 ** t.across[i]! * 0.6)];
  if (b[6]! > mid + window || b[7]! < mid - window) return false;
  return away(b, axes[0]![i]!, axes[1]![i]!, axes[2]![i]!) < reach * reach;
}
