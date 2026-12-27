import { type Cell, faceOf, unbend, upIn, type Vec3 } from '@hkp/contract';
import { type Grid, grainOf, HOLE, MARGIN, nearestIn, STEPS, valueIn, WIDE } from '@hkp/data';
import { fromLight, type Sheets, SIDE } from './net.ts';

/** How a field is made. Two builds with the same rules make the same tiles, whenever and in whatever order. */
export interface Rules {
  readonly radius: number;
  readonly bands: number;
  readonly height: boolean;
  readonly light: boolean;
  /** Whether the numbers have no mean, so that each comes from one place of the source. */
  readonly nearest?: true;
  /** How far off the source is, by its own account. */
  readonly off: number;
  /** The smallest difference that is kept, for everything but heights. */
  readonly step: number;
  /** Over how many metres a finer map goes over into the one under it. */
  readonly blend: number;
}

/**
 * What 1 is worth on a level. For heights it follows the grain: a slope between two numbers is then never off by more than
 * 1 in 128, which nobody sees. But it is never much finer than what the source knows. It is a power of two, so that no
 * digit is lost when a graphics chip works with it.
 */
export function stepOf(level: number, { height, radius, off, step }: Rules): number {
  if (!height) return step;
  const fine = Math.max(grainOf(level, radius) / 128, off / 4);
  return 2 ** Math.floor(Math.log2(fine));
}

/** What lies under a finer map: the numbers of a field in a direction, as fine as they are there. */
export type Under = (up: Vec3, out: Float64Array) => void;

/**
 * Makes the numbers of a tile. Each one follows from its direction and the level alone, so tiles that share an edge have
 * the same numbers on it, and it does not matter which was made first.
 */
export function gridOf(cell: Cell, sheets: Sheets, rules: Rules, under?: Under, there?: There): Drawn {
  const { bands, light, nearest, radius } = rules;
  const [step, grain] = [there?.stepAt(cell.level) ?? stepOf(cell.level, rules), grainOf(cell.level, radius)];
  const lists = Array.from({ length: bands }, () => new Int32Array(WIDE * WIDE));
  const [own, low] = [new Float64Array(bands), new Float64Array(bands)];
  const seen = light ? fromLight : (v: number): number => v;
  let whole = true;
  for (let j = 0; j < WIDE; j++) {
    for (let i = 0; i < WIDE; i++) {
      const up = upIn(cell, (i - MARGIN) / STEPS, (j - MARGIN) / STEPS);
      const known = nearest ? sheets.nearest(up, own) : sheets.mean(up, grain, own);
      const part = under ? (known > 0 ? partOf(up, sheets, rules) : 0) : known > 0.5 ? 1 : 0;
      if (part < 1) {
        whole = false;
        if (under) under(up, low);
        else low.fill(Number.NaN);
      }
      for (let b = 0; b < bands; b++) {
        const v = mixed(part ? seen(own[b]!) : Number.NaN, low[b]!, part);
        lists[b]![j * WIDE + i] = Number.isNaN(v) ? HOLE : Math.round(v / step);
      }
    }
  }
  if (there) join(cell, lists, there);
  return { grid: { cell, step, bands: lists }, whole };
}

/** The tiles that are there already. */
export interface There {
  stepAt(level: number): number | undefined;
  sameLevel(level: number, beside: readonly Vec3[], at: Vec3): readonly number[] | undefined;
}
/** Takes the numbers along the edges from the tiles beside it that are there already, because those do not change. */
function join(cell: Cell, lists: readonly Int32Array[], there: There): void {
  for (let k = 0; k <= STEPS; k++) {
    for (const [i, j] of [
      [k, 0],
      [k, STEPS],
      [0, k],
      [STEPS, k],
    ] as const) {
      const near = (di: number, dj: number): Vec3 => upIn(cell, (i + di) / STEPS, (j + dj) / STEPS);
      const beside = [near(-0.5, -0.5), near(0.5, -0.5), near(-0.5, 0.5), near(0.5, 0.5)];
      const is = there.sameLevel(cell.level, beside, near(0, 0));
      if (!is) continue;
      for (const [b, list] of lists.entries()) list[(j + MARGIN) * WIDE + i + MARGIN] = is[b]!;
    }
  }
}
export interface Drawn {
  readonly grid: Grid;
  /** Whether all of it is from the source, and nothing from what lies under it. */
  readonly whole: boolean;
}

const spare = new Float64Array(4);
/**
 * How much of a number is from the finer map, from 0 to 1. Near its edge, and near holes in it, the finer map goes over into
 * the one under it without a step.
 */
function partOf(up: Vec3, sheets: Sheets, { blend, bands, nearest }: Rules): number {
  const known = sheets.mean(up, blend, spare.subarray(0, bands));
  const part = Math.min(1, Math.max(0, 2 * known - 1));
  // what has no mean changes over in one place, half way
  if (nearest) return part < 0.5 ? 0 : 1;
  return part * part * (3 - 2 * part);
}
const mixed = (own: number, low: number, part: number): number =>
  part === 1 || (part > 0 && Number.isNaN(low)) ? own : part ? own * part + low * (1 - part) : low;

/**
 * How far a tile is at most from a finer one that lies in one of its quarters, wherever one looks. The second number says
 * the same of all that the finer one knows. It has no end where the coarse one has a hole and the finer one has none.
 */
export function apart(coarse: Grid, fine: Grid, nearest = false): readonly [far: number, lost: number] {
  if (nearest) return apartByNearest(coarse, fine);
  // both go in straight lines between their numbers, so they are furthest apart at one of the finer ones
  const [ox, oy] = [(fine.cell.x % 2) * (STEPS / 2), (fine.cell.y % 2) * (STEPS / 2)];
  let [far, lost] = [0, 0];
  fine.bands.forEach((list, b) => {
    const from = coarse.bands[b]!;
    for (let j = 0; j <= STEPS; j++) {
      for (let i = 0; i <= STEPS; i++) {
        const v = list[(j + MARGIN) * WIDE + i + MARGIN]!;
        if (v === HOLE) continue;
        const d = Math.abs(valueIn(from, coarse.step, ox + i / 2, oy + j / 2) - v * fine.step);
        if (Number.isNaN(d)) lost = Number.POSITIVE_INFINITY;
        else if (d > far) far = d;
      }
    }
  });
  return [far, Math.max(far, lost)];
}

/**
 * The same for numbers that have no mean. An edge between two of them never lies in quite the same place in a coarse tile,
 * and that is no error. So `far` asks only whether the coarse one says the same close by. But `lost` counts every difference,
 * because a finer tile with a truer edge is worth having.
 */
function apartByNearest(coarse: Grid, fine: Grid): readonly [far: number, lost: number] {
  const [ox, oy] = [(fine.cell.x % 2) * (STEPS / 2), (fine.cell.y % 2) * (STEPS / 2)];
  const is = new Float64Array(fine.bands.length);
  let [far, lost] = [0, 0];
  for (let j = 0; j <= STEPS; j++) {
    for (let i = 0; i <= STEPS; i++) {
      fine.bands.forEach((list, b) => {
        is[b] = nearestIn(list, fine.step, i, j);
      });
      if (is.every(Number.isNaN)) continue;
      const [x, y] = [ox + i / 2, oy + j / 2];
      far = Math.max(far, offNear(coarse, x, y, is));
      // half way between two coarse numbers, a finer one reaches into the places of both
      for (const cx of i % 2 ? [x - 0.5, x + 0.5] : [x])
        for (const cy of j % 2 ? [y - 0.5, y + 0.5] : [y]) lost = Math.max(lost, offAt(coarse, cx, cy, is));
    }
  }
  return [far, Math.max(far, lost)];
}
/** How far the numbers of a place are from those at a crossing. All of them belong together, so the worst one counts. */
function offAt({ bands, step }: Grid, i: number, j: number, is: Float64Array): number {
  let off = 0;
  for (let b = 0; b < is.length; b++) {
    if (Number.isNaN(is[b]!)) continue;
    const d = Math.abs(nearestIn(bands[b]!, step, i, j) - is[b]!);
    if (Number.isNaN(d)) return Number.POSITIVE_INFINITY;
    if (d > off) off = d;
  }
  return off;
}
/** The same for the one of the four crossings round a spot that comes closest. It is 0 if all four are holes. */
function offNear(grid: Grid, i: number, j: number, is: Float64Array): number {
  const [x, y] = [Math.min(STEPS - 1, Math.floor(i)), Math.min(STEPS - 1, Math.floor(j))];
  const off = Math.min(
    offAt(grid, x, y, is),
    offAt(grid, x + 1, y, is),
    offAt(grid, x, y + 1, is),
    offAt(grid, x + 1, y + 1, is),
  );
  return Number.isFinite(off) ? off : 0;
}

/** What a tile says, and what was measured in it: the least and the most of both, and how far they are apart. */
export interface Truth {
  readonly error: number;
  readonly least: number;
  readonly most: number;
}

/**
 * Looks at every number of the source that lies in a tile, and at every number of the tile. Where a finer map goes over
 * into the one under it, the tile is held against what the two say together.
 */
export function truthOf({ grid, whole }: Drawn, sheets: Sheets, rules: Rules, under?: Under): Truth {
  const { cell, step, bands } = grid;
  const [low, own] = [new Float64Array(bands.length), new Float64Array(bands.length)];
  let [error, least, most] = [0, Infinity, -Infinity];
  for (const list of bands) {
    for (const v of list) {
      if (v === HOLE) continue;
      least = Math.min(least, v * step);
      most = Math.max(most, v * step);
    }
  }
  const n = 2 ** cell.level;
  const sheet = sheets.all[0]!;
  for (const [y, x0, x1] of rowsIn(cell, sheets)) {
    let [square, across] = [undefined as Float32Array | undefined, -1];
    for (let c = x0; c <= x1; c++) {
      const x = sheets.round ? ((c % sheets.width) + sheets.width) % sheets.width : c;
      const up = sheets.up(x, y);
      const [face, u, v] = faceOf(up);
      if (face !== cell.face) continue;
      const [i, j] = [(unbend(u) * n - cell.x) * STEPS, (unbend(v) * n - cell.y) * STEPS];
      if (i < 0 || j < 0 || i > STEPS || j > STEPS) continue;
      const here = x - (x % SIDE);
      if (!square || here !== across) [square, across] = [sheet.square(x, y), here];
      const at = ((y % SIDE) * SIDE + (x % SIDE)) * bands.length;
      const part = whole || !under ? 1 : partOf(up, sheets, rules);
      if (part < 1) under!(up, low);
      for (let b = 0; b < bands.length; b++) {
        const raw = square[at + b]!;
        own[b] = raw;
        if (Number.isNaN(raw)) continue;
        const is = mixed(rules.light ? fromLight(raw) : raw, low[b]!, part);
        own[b] = is;
        least = Math.min(least, is);
        most = Math.max(most, is);
        if (rules.nearest) continue;
        const d = Math.abs(valueIn(bands[b]!, step, i, j) - is);
        if (d > error) error = d;
      }
      if (rules.nearest) error = Math.max(error, offNear(grid, i, j, own));
    }
  }
  return { error, least, most };
}

/** Which rows of the source a tile lies in, and between which columns in each of them. */
function* rowsIn(cell: Cell, sheets: Sheets): Iterable<readonly [y: number, x0: number, x1: number]> {
  const { width } = sheets;
  const { height } = sheets.all[0]!;
  // along each edge, and through the middle for a cell with a pole in it
  let [top, bottom] = [Infinity, -Infinity];
  const spots: (readonly [number, number])[] = [];
  const PARTS = 64;
  for (let k = 0; k <= PARTS; k++) {
    for (const [i, j] of [
      [k / PARTS, 0],
      [k / PARTS, 1],
      [0, k / PARTS],
      [1, k / PARTS],
    ] as const) {
      const at = sheets.at(upIn(cell, i, j));
      spots.push(at);
      top = Math.min(top, at[1]);
      bottom = Math.max(bottom, at[1]);
    }
  }
  const n = 2 ** cell.level;
  const pole = cell.face % 3 === 2 && holdsMiddle(cell.x, n) && holdsMiddle(cell.y, n);
  if (pole) {
    if ((cell.face === 2) === sheets.net.lat[0] > sheets.net.lat[1]) top = 0;
    else bottom = height - 1;
  }
  // an edge can bend out a little further between two spots
  const slack = 1 + (bottom - top) / PARTS;
  const first = spots[0]![0];
  let [left, right] = [Infinity, -Infinity];
  for (const [x] of spots) {
    // the short way round the globe
    const c = sheets.round ? x + width * Math.round((first - x) / width) : x;
    left = Math.min(left, c);
    right = Math.max(right, c);
  }
  const wide = 1 + (right - left) / PARTS;
  let [x0, x1] = [Math.floor(left - wide), Math.ceil(right + wide)];
  if (pole || (sheets.round && x1 - x0 >= width)) [x0, x1] = [0, width - 1];
  if (!sheets.round) [x0, x1] = [Math.max(0, x0), Math.min(width - 1, x1)];
  for (
    let y = Math.max(0, Math.floor(top - slack));
    y <= Math.min(height - 1, Math.ceil(bottom + slack));
    y++
  )
    yield [y, x0, x1];
}
/** Whether the middle of a face lies in this column or row, or on its edge. */
const holdsMiddle = (x: number, n: number): boolean => x <= n / 2 && x + 1 >= n / 2;

/** Whether any of the source lies in a cell or near it. */
export function touches(cell: Cell, sheets: Sheets): boolean {
  if (sheets.round && Math.abs(sheets.net.lat[0] - sheets.net.lat[1]) >= 180 - 1e-6) return true;
  for (const [, x0, x1] of rowsIn(cell, sheets)) if (x1 >= x0) return true;
  return false;
}
