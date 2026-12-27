import { type Cell, sideOf, unbend, type Vec3 } from '@hkp/contract';
import { type Columns, readColumns, writeColumns } from './columns.ts';

/**
 * One tile of a measured map: numbers at the crossings of a net that is laid over a cell of the globe.
 *
 * The net has `STEPS` steps along each side, so it has numbers on all four edges. Two tiles of the same level that lie
 * beside each other have the very same numbers on the edge that they share. Outside the edges there is one more row, so
 * that the slope is known at the edge without looking at the neighbour.
 */
export const STEPS = 256;
export const MARGIN = 1;
/** How many numbers lie along one side of a tile. */
export const WIDE = STEPS + 1 + 2 * MARGIN;

/** How far apart the numbers of a level are, in metres, on a globe with this radius. */
export const grainOf = (level: number, radius: number): number => (sideOf(level) * radius) / STEPS;
/** The first level on which the numbers are no further apart than this. */
export const levelFor = (grain: number, radius: number): number =>
  Math.max(0, Math.ceil(Math.log2(grainOf(0, radius) / grain) - 1e-9));

export interface Grid {
  readonly cell: Cell;
  /** The numbers are kept as whole ones, and this is what 1 of them is worth. */
  readonly step: number;
  /** One list for each band, row after row. `HOLE` where nothing was measured. */
  readonly bands: readonly Int32Array[];
}
export const HOLE = -(2 ** 31);

interface Head {
  readonly cell: readonly [face: number, level: number, x: number, y: number];
  readonly step: number;
  readonly bands: number;
}

/**
 * Packs a tile. Ground is much like the ground beside it, so what is kept is how far each number is from what its
 * neighbours to the left and above would make of it. Those are small numbers, and small numbers pack well. Nothing is lost.
 */
export function writeGrid({ cell, step, bands }: Grid): Uint8Array {
  const columns: Columns = {};
  bands.forEach((list, b) => {
    const [off, holes] = [new Uint32Array(list.length), new Uint8Array(list.length)];
    const row = new Int32Array(list.length);
    let [most, some] = [0, false];
    for (let i = 0; i < list.length; i++) {
      const guess = guessAt(row, i);
      if (list[i] === HOLE) {
        // a hole is as its neighbours would have it, so that it costs nothing
        [holes[i], some, row[i]] = [1, true, guess];
        continue;
      }
      row[i] = list[i]!;
      const d = list[i]! - guess;
      // small ones of both signs become small ones without a sign: 0, -1, 1, -2, 2
      off[i] = d < 0 ? -2 * d - 1 : 2 * d;
      most = Math.max(most, off[i]!);
    }
    // the bytes that say much lie apart from those that are nearly always the same
    for (let k = 0; k < 4 && (k === 0 || most >= 256 ** k); k++) {
      columns[`${b}.${k}`] = Uint8Array.from(off, (v) => (v >>> (8 * k)) & 255);
    }
    if (some) columns[`${b}.holes`] = holes;
  });
  const head: Head = { cell: [cell.face, cell.level, cell.x, cell.y], step, bands: bands.length };
  return writeColumns(head, columns);
}

function guessAt(row: Int32Array, i: number): number {
  const x = i % WIDE;
  if (i < WIDE) return x ? row[i - 1]! : 0;
  return x ? row[i - 1]! + row[i - WIDE]! - row[i - WIDE - 1]! : row[i - WIDE]!;
}

export function readGrid(bytes: Uint8Array): Grid {
  const { head, columns } = readColumns<Head>(bytes);
  const [face, level, x, y] = head.cell;
  const bands = Array.from({ length: head.bands }, (_, b) => {
    const planes = [0, 1, 2, 3].flatMap((k) => columns[`${b}.${k}`] ?? []) as Uint8Array[];
    const holes = columns[`${b}.holes`];
    const row = new Int32Array(WIDE * WIDE);
    for (let i = 0; i < row.length; i++) {
      let v = 0;
      for (let k = planes.length - 1; k >= 0; k--) v = v * 256 + planes[k]![i]!;
      row[i] = guessAt(row, i) + (v % 2 ? -(v + 1) / 2 : v / 2);
    }
    if (holes) for (let i = 0; i < row.length; i++) if (holes[i]) row[i] = HOLE;
    return row;
  });
  return { cell: { face, level, x, y }, step: head.step, bands };
}

/**
 * The number at a spot of a tile, on a straight line between the four round it. `i` and `j` count the steps from its first
 * corner. Not a number where one of the four was not measured.
 */
export function valueIn(list: Int32Array, step: number, i: number, j: number): number {
  // this is asked for every number of a source, so it makes no lists
  const x = Math.min(STEPS - 1, Math.floor(i));
  const y = Math.min(STEPS - 1, Math.floor(j));
  const s = i - x;
  const t = j - y;
  const at = (y + MARGIN) * WIDE + x + MARGIN;
  const a = list[at]!;
  const b = list[at + 1]!;
  const c = list[at + WIDE]!;
  const d = list[at + WIDE + 1]!;
  if (a === HOLE || b === HOLE || c === HOLE || d === HOLE) {
    // one that has no weight does not matter, even if it is a hole
    const [left, up] = [s < 1, t < 1];
    if ((a === HOLE && left && up) || (b === HOLE && s > 0 && up)) return Number.NaN;
    if ((c === HOLE && left && t > 0) || (d === HOLE && s > 0 && t > 0)) return Number.NaN;
  }
  return ((a * (1 - s) + b * s) * (1 - t) + (c * (1 - s) + d * s) * t) * step;
}

/**
 * The number of a tile that lies closest to a spot. It is for numbers that have no mean, such as those that stand for the
 * names of owners. Between two of them there is an edge and nothing else.
 */
export function nearestIn(list: Int32Array, step: number, i: number, j: number): number {
  const v = list[(Math.round(j) + MARGIN) * WIDE + Math.round(i) + MARGIN]!;
  return v === HOLE ? Number.NaN : v * step;
}
/** How the numbers of a map are read between the crossings of its net. */
export const readerOf = (mean: string | undefined): typeof valueIn =>
  mean === 'nearest' ? nearestIn : valueIn;

/** Where a direction meets the plane of a face, also if it lies a little outside of that face. */
export function onPlane(face: number, [x, y, z]: Vec3): readonly [u: number, v: number] {
  if (face === 0) return [y / x, z / x];
  if (face === 1) return [-x / y, z / y];
  if (face === 2) return [-x / z, -y / z];
  if (face === 3) return [z / x, y / x];
  return face === 4 ? [z / y, -x / y] : [-y / z, -x / z];
}
/** Where a direction meets a cell, in steps from its first corner. */
export function spotIn(c: Cell, up: Vec3): readonly [i: number, j: number] {
  const [u, v] = onPlane(c.face, up);
  const n = 2 ** c.level;
  return [(unbend(u) * n - c.x) * STEPS, (unbend(v) * n - c.y) * STEPS];
}

/** The cell of a coarser level that holds this one. */
export const above = (c: Cell, level: number): Cell => ({
  ...{ face: c.face, level },
  ...{ x: Math.floor(c.x / 2 ** (c.level - level)), y: Math.floor(c.y / 2 ** (c.level - level)) },
});
export const holds = (a: Cell, c: Cell): boolean => {
  if (a.level > c.level || a.face !== c.face) return false;
  const b = above(c, a.level);
  return a.x === b.x && a.y === b.y;
};
