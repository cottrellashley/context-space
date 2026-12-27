import { type Shape, type Sheet, STRIDE } from './shapes.ts';
import type { Vec } from './space.ts';

/** One way to draw a shape: which of its corners, and how far it is then from what it should be, in the shape's own units. */
export interface Grade {
  /** Three corners for each triangle. */
  readonly order: Uint16Array | Uint32Array;
  readonly off: number;
}

/** How far a coarser one may be off, against how far the shape reaches from its own middle. */
const LADDER = [0.002, 0.005, 0.0125, 0.03, 0.075, 0.19, 0.45];
/** A grade is worth having if it has fewer triangles than the one before it by this. */
const FEWER = 0.7;
/** About so many corners of a sheet are looked at, spread over all of it. */
const LOOKED = 500;

/** The room that a shape takes up, in its own units. */
export interface Room {
  /** How far it reaches from its own zero. */
  readonly reach: number;
  /** The box around it: its middle, and how far that goes each way. */
  readonly middle: Vec;
  readonly half: Vec;
}
export function roomOf(shape: Shape): Room {
  let room = ROOM.get(shape.corners);
  if (!room) {
    const c = shape.corners;
    let far = 0;
    let [ax, ay, az] = [c[0] ?? 0, c[1] ?? 0, c[2] ?? 0];
    let [bx, by, bz] = [ax, ay, az];
    for (let i = 0; i < c.length; i += STRIDE) {
      const [x, y, z] = [c[i]!, c[i + 1]!, c[i + 2]!];
      far = Math.max(far, x * x + y * y + z * z);
      if (x < ax) ax = x;
      if (x > bx) bx = x;
      if (y < ay) ay = y;
      if (y > by) by = y;
      if (z < az) az = z;
      if (z > bz) bz = z;
    }
    room = {
      reach: Math.sqrt(far),
      middle: [(ax + bx) / 2, (ay + by) / 2, (az + bz) / 2],
      half: [(bx - ax) / 2, (by - ay) / 2, (bz - az) / 2],
    };
    ROOM.set(shape.corners, room);
  }
  return room;
}
const ROOM = new WeakMap<Float32Array, Room>();
const FINEST = new WeakMap<Float32Array, Grade['order']>();
const GRADES = new WeakMap<Float32Array, readonly Grade[]>();

/** All its triangles. */
export function orderOf(shape: Shape): Grade['order'] {
  let order = FINEST.get(shape.corners);
  if (!order) {
    order = joined(
      shape,
      shape.sheets.map(({ rows, cols }) => [every(rows, 1, 1), every(cols, 1, 1)]),
    );
    FINEST.set(shape.corners, order);
  }
  return order;
}

/**
 * The ways to draw a shape, the finest first. The others leave out rows and columns of its sheets, so they use the same
 * corners. A sheet that is bent much keeps more of them than one that is nearly flat.
 */
export function gradesOf(shape: Shape): readonly Grade[] {
  let grades = GRADES.get(shape.corners);
  if (!grades) {
    grades = graded(shape);
    GRADES.set(shape.corners, grades);
  }
  return grades;
}

/** Its triangles as a list of corners, with all numbers of each, for whoever does not draw it but looks at it. */
export function soupOf(shape: Shape): Float32Array {
  const order = orderOf(shape);
  const soup = new Float32Array(order.length * STRIDE);
  order.forEach((c, i) => {
    soup.set(shape.corners.subarray(c * STRIDE, (c + 1) * STRIDE), i * STRIDE);
  });
  return soup;
}

type Kept = readonly number[];
/** Every so many of `n` steps, with the first and the last, and at least `least` of them. */
function every(n: number, step: number, least: number): Kept {
  const m = Math.min(n, Math.max(least, Math.ceil(n / step)));
  return Array.from({ length: m + 1 }, (_, k) => Math.round((k * n) / m));
}
/** Whether two corners are at one place. */
function apart(shape: Shape): (a: number, b: number) => boolean {
  const c = shape.corners;
  const least = roomOf(shape).reach * 1e-6;
  return (a, b) =>
    Math.abs(c[a * STRIDE]! - c[b * STRIDE]!) +
      Math.abs(c[a * STRIDE + 1]! - c[b * STRIDE + 1]!) +
      Math.abs(c[a * STRIDE + 2]! - c[b * STRIDE + 2]!) >
    least;
}

/** The triangles that are left of each sheet, without those that have no width, and all that are in no sheet. */
function joined(shape: Shape, kept: readonly (readonly [rows: Kept, cols: Kept])[]): Grade['order'] {
  // in a shape that changes they may have some the next time
  const wide = shape.version ? () => true : apart(shape);
  const most = kept.reduce((n, [r, k]) => n + 6 * (r.length - 1) * (k.length - 1), shape.loose.length);
  const all = shape.corners.length / STRIDE > 65536 ? new Uint32Array(most) : new Uint16Array(most);
  let n = 0;
  shape.sheets.forEach(({ first, cols }, s) => {
    const [rows, across] = kept[s]!;
    for (let i = 1; i < rows.length; i++) {
      const [low, top] = [first + rows[i - 1]! * (cols + 1), first + rows[i]! * (cols + 1)];
      for (let j = 1; j < across.length; j++) {
        const [a, b] = [low + across[j - 1]!, low + across[j]!];
        const [d, e] = [top + across[j - 1]!, top + across[j]!];
        if (wide(d, e)) {
          all[n++] = a;
          all[n++] = e;
          all[n++] = d;
        }
        if (wide(a, b)) {
          all[n++] = a;
          all[n++] = b;
          all[n++] = e;
        }
      }
    }
  });
  for (const i of shape.loose) all[n++] = i;
  return n === most ? all : all.slice(0, n);
}

/**
 * How far a sheet is off when only some of its rows or columns are kept: how far each corner that is left out stands from
 * the line between those beside it that stay. Along the surface that matters less than out of it, but not at a rim. Where
 * the surface would face another way the light on it is wrong, and a drawn edge must stay where it is.
 */
function offOf(c: Float32Array, sheet: Sheet, kept: Kept, down: boolean, closed: boolean): number {
  const { first, rows, cols } = sheet;
  const n = down ? rows : cols;
  const m = down ? cols : rows;
  const step = (down ? cols + 1 : 1) * STRIDE;
  const line = (down ? 1 : cols + 1) * STRIDE;
  // of a large sheet only some lines are looked at
  const next = Math.max(1, Math.floor(((n + 1) * (m + 1)) / LOOKED));
  // this runs over every corner of every shape several times, so it goes without lists
  let most = 0;
  for (let k = 1; k < kept.length; k++) {
    const from = kept[k - 1]!;
    const to = kept[k]!;
    for (let i = from + 1; i < to; i++) {
      const v = (i - from) / (to - from);
      const u = 1 - v;
      for (let j = 0; j <= m; j = j === m ? m + 1 : Math.min(m, j + next)) {
        const own = first * STRIDE + j * line;
        const p = own + i * step;
        const q = own + from * step;
        const r = own + to * step;
        const x = c[p]! - c[q]! * u - c[r]! * v;
        const y = c[p + 1]! - c[q + 1]! * u - c[r + 1]! * v;
        const z = c[p + 2]! - c[q + 2]! * u - c[r + 2]! * v;
        const far = Math.sqrt(x * x + y * y + z * z);
        const nx = c[p + 3]!;
        const ny = c[p + 4]!;
        const nz = c[p + 5]!;
        const rim = (j === 0 || j === m) && !(down && closed);
        most = Math.max(most, rim ? far : 0.3 * far, Math.abs(x * nx + y * ny + z * nz));
        const wide = Math.sqrt(
          (c[r]! - c[q]!) ** 2 + (c[r + 1]! - c[q + 1]!) ** 2 + (c[r + 2]! - c[q + 2]!) ** 2,
        );
        const lx = c[q + 3]! * u + c[r + 3]! * v;
        const ly = c[q + 4]! * u + c[r + 4]! * v;
        const lz = c[q + 5]! * u + c[r + 5]! * v;
        const long = Math.sqrt(lx * lx + ly * ly + lz * lz) || 1;
        const light = Math.sqrt((nx - lx / long) ** 2 + (ny - ly / long) ** 2 + (nz - lz / long) ** 2);
        most = Math.max(most, 0.3 * wide * light);
        most = Math.max(
          most,
          0.3 * Math.abs(c[p + 9]! - c[q + 9]! * u - c[r + 9]! * v),
          0.3 * Math.abs(c[p + 10]! - c[q + 10]! * u - c[r + 10]! * v),
        );
        for (let e = 11; e < 14; e++) {
          const a = c[p + e]!;
          const b = c[q + e]!;
          const d = c[r + e]!;
          if (a >= 7 && b >= 7 && d >= 7) continue;
          const off = Math.abs(a - b * u - d * v);
          if (off > 1e-4) most = Math.max(most, (0.5 * wide * off) / (Math.abs(a - b) + Math.abs(a - d)));
        }
      }
    }
  }
  return most;
}

/** What can be left out of a sheet one way: how far off that is, and what is kept. */
interface Choice {
  readonly off: number;
  readonly kept: Kept;
}
function choices(
  shape: Shape,
  sheet: Sheet,
  down: boolean,
  closed: boolean,
  least: number,
  far: number,
): Choice[] {
  const n = down ? sheet.rows : sheet.cols;
  const all: Choice[] = [{ off: 0, kept: every(n, 1, 1) }];
  for (let step = 2; ; step *= 2) {
    const kept = every(n, step, least);
    if (kept.length >= all[all.length - 1]!.kept.length) return all;
    const off = offOf(shape.corners, sheet, kept, down, closed);
    if (off > far) return all;
    all.push({ off, kept });
  }
}

function graded(shape: Shape): readonly Grade[] {
  const grades: Grade[] = [{ order: orderOf(shape), off: 0 }];
  if (!shape.sheets.length) return grades;
  const reach = roomOf(shape).reach;
  const wide = apart(shape);
  const far = LADDER[LADDER.length - 1]! * reach;
  const ways = shape.sheets.map((sheet) => {
    const { first, rows, cols } = sheet;
    const at = (i: number, j: number): number => first + i * (cols + 1) + j;
    const some = [0, rows >> 2, rows >> 1, (3 * rows) >> 2, rows];
    const closed = cols > 2 && some.every((i) => !wide(at(i, 0), at(i, cols)));
    const pole = (i: number): boolean => closed && !wide(at(i, 0), at(i, Math.round(cols / 3)));
    return {
      down: choices(shape, sheet, true, closed, pole(0) && pole(rows) ? 2 : 1, far),
      across: choices(shape, sheet, false, closed, closed ? 3 : 1, far),
    };
  });
  let before = grades[0]!.order.length;
  for (const share of LADDER) {
    let off = 0;
    const kept = ways.map(({ down, across }): readonly [Kept, Kept] => {
      let best: readonly [Choice, Choice] = [down[0]!, across[0]!];
      for (const d of down)
        for (const a of across)
          if (
            d.off + a.off <= share * reach &&
            (d.kept.length - 1) * (a.kept.length - 1) < (best[0].kept.length - 1) * (best[1].kept.length - 1)
          )
            best = [d, a];
      off = Math.max(off, best[0].off + best[1].off);
      return [best[0].kept, best[1].kept];
    });
    const most = kept.reduce((n, [r, k]) => n + 6 * (r.length - 1) * (k.length - 1), shape.loose.length);
    if (most > before * FEWER) continue;
    grades.push({ order: joined(shape, kept), off });
    before = most;
  }
  return grades;
}
