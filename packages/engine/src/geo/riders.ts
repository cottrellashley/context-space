import type { Ago } from '../time/ago.ts';
import type { Detail } from './detail.ts';
import type { Plates } from './read.ts';
import type { Rings } from './rings.ts';

/** How far a line is looked for from a corner, as an angle. About sixty kilometres. */
const NEAR = 0.0095;
/** The width of the boxes of space that the plates' own coasts are sorted into, and how many there are to a side. */
const BOX = 0.036;
const ACROSS = Math.ceil(2 / BOX) + 2;
/** A side of a coast is put into the box at every such step along it, so this is how far away it may have to be looked for. */
const STRIDE = BOX / 2;
const REACH = NEAR + STRIDE / 2;
/** Nothing here is carried further than this from where it is today. */
const FURTHEST = 0.09;

/**
 * A fine coast of today that is carried back with the plates it stands on. Every corner has a plate of its own, so a coast that
 * two plates share is stretched where they part.
 *
 * The plates come with a coarser line of the same coast. Each corner also knows the nearest point of that, so the fine line can
 * go over into the coarse one, and a drawing can change from the one to the other without anybody seeing it.
 */
export class Riders {
  readonly #detail: Detail;
  readonly #plates: Plates;
  /** For each corner of the fine coast, its plate, and the nearest point of the coarse one. */
  readonly #plate: Int32Array;
  readonly #coarse: Float32Array;
  /** 1 for a ring that has nothing beside it in the coarse line: an island that was too small for it. */
  readonly fresh: Uint8Array;
  readonly #moved = new Map<Rings, Rings>();
  #last: readonly [level: Rings | undefined, ago: Ago, much: number] = [undefined, 0, 0];

  constructor(detail: Detail, plates: Plates) {
    this.#detail = detail;
    this.#plates = plates;
    const { points, corners, starts, count } = detail.all;
    this.#plate = new Int32Array(corners);
    this.#coarse = Float32Array.from(points.subarray(0, corners * 3));
    this.fresh = new Uint8Array(count);
    this.#settle(starts, count);
  }

  /** The rings of a level of detail, where they were at a moment. `much` is 1 for the fine line and 0 for the coarse one. */
  at(error: number, ago: Ago, much: number): Rings {
    const level = this.#detail.at(error);
    if (ago === 0 && much >= 1) return level;
    let moved = this.#moved.get(level);
    if (!moved) {
      moved = level.twin(FURTHEST);
      this.#moved.set(level, moved);
      this.#last = [undefined, 0, 0];
    }
    const [last, then, before] = this.#last;
    if (last === level && then === ago && before === much) return moved;
    this.#last = [level, ago, much];
    const rows = this.#plates.motion.pose(ago).rows;
    const corners = this.#detail.cornersOf(level);
    const to = moved.points;
    for (let i = 0; i < corners.length; i++) {
      const m = rows[this.#plate[corners[i]!]!]!;
      const p = i * 3;
      const q = corners[i]! * 3;
      const x = this.#coarse[q]! + (level.points[p]! - this.#coarse[q]!) * much;
      const y = this.#coarse[q + 1]! + (level.points[p + 1]! - this.#coarse[q + 1]!) * much;
      const z = this.#coarse[q + 2]! + (level.points[p + 2]! - this.#coarse[q + 2]!) * much;
      to[p] = m[0]! * x + m[1]! * y + m[2]! * z;
      to[p + 1] = m[3]! * x + m[4]! * y + m[5]! * z;
      to[p + 2] = m[6]! * x + m[7]! * y + m[8]! * z;
    }
    return moved;
  }

  /** The plate under a direction, or beside it: that of the piece of land whose edge comes nearest, taking each for round. */
  plateAt(x: number, y: number, z: number): number {
    const { rings, shapes } = this.#plates;
    let least = Number.POSITIVE_INFINITY;
    let plate = 0;
    for (let ring = 0; ring < rings.count; ring++) {
      if (shapes[ring]!.kind !== 'coast') continue;
      const c = ring * 4;
      const near = rings.caps[c]! * x + rings.caps[c + 1]! * y + rings.caps[c + 2]! * z;
      const off = Math.acos(Math.min(1, near)) / rings.caps[c + 3]!;
      if (off < least) [least, plate] = [off, shapes[ring]!.plate];
    }
    return plate;
  }

  /** Find the plate and the nearest point of the coarse line for every corner. */
  #settle(starts: Int32Array, count: number): void {
    const { points } = this.#detail.all;
    const sides = this.#sorted();
    for (let ring = 0; ring < count; ring++) {
      const first = starts[ring]!;
      const end = starts[ring + 1]!;
      let found = 0;
      let last = -1;
      for (let i = first; i < end; i++) {
        const plate = this.#nearest(sides, i, points[i * 3]!, points[i * 3 + 1]!, points[i * 3 + 2]!);
        if (plate >= 0) found++;
        // a corner with nothing near it goes with the one before
        last = plate >= 0 ? plate : last;
        this.#plate[i] = last;
      }
      if (last < 0) last = this.plateAt(points[first * 3]!, points[first * 3 + 1]!, points[first * 3 + 2]!);
      for (let i = first; i < end && this.#plate[i]! < 0; i++) this.#plate[i] = last;
      if (found * 2 < end - first) this.fresh[ring] = 1;
    }
  }

  /** The plate of the nearest side of the coarse coast. Writes down which point of it is the nearest. */
  #nearest(sides: Sides, corner: number, x: number, y: number, z: number): number {
    const line = this.#plates.rings.points;
    let least = NEAR * NEAR;
    let plate = -1;
    const [i0, i1] = [box(x - REACH), box(x + REACH)];
    const [j0, j1] = [box(y - REACH), box(y + REACH)];
    const [k0, k1] = [box(z - REACH), box(z + REACH)];
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        for (let k = k0; k <= k1; k++) {
          for (let at = sides.heads[(i * ACROSS + j) * ACROSS + k]!; at >= 0; at = sides.next[at]!) {
            const a = sides.from[at]! * 3;
            const b = sides.to[at]! * 3;
            const px = line[a]!;
            const py = line[a + 1]!;
            const pz = line[a + 2]!;
            const dx = line[b]! - px;
            const dy = line[b + 1]! - py;
            const dz = line[b + 2]! - pz;
            const along =
              ((x - px) * dx + (y - py) * dy + (z - pz) * dz) / (dx * dx + dy * dy + dz * dz || 1);
            const u = Math.min(1, Math.max(0, along));
            const ex = px + dx * u - x;
            const ey = py + dy * u - y;
            const ez = pz + dz * u - z;
            const off = ex * ex + ey * ey + ez * ez;
            if (off >= least) continue;
            least = off;
            plate = sides.on[at]!;
            this.#coarse[corner * 3] = x + ex;
            this.#coarse[corner * 3 + 1] = y + ey;
            this.#coarse[corner * 3 + 2] = z + ez;
          }
        }
      }
    }
    return plate;
  }

  /** The sides of the coarse coast, by the boxes of space they pass through. */
  #sorted(): Sides {
    const { rings, shapes } = this.#plates;
    const { points } = rings;
    const heads = new Int32Array(ACROSS ** 3).fill(-1);
    const next: number[] = [];
    const from: number[] = [];
    const to: number[] = [];
    const on: number[] = [];
    for (let ring = 0; ring < rings.count; ring++) {
      const { kind, plate } = shapes[ring]!;
      if (kind !== 'coast') continue;
      const first = rings.starts[ring]!;
      const end = rings.starts[ring + 1]!;
      for (let i = first; i < end; i++) {
        const p = i * 3;
        const q = (i + 1 < end ? i + 1 : first) * 3;
        const dx = points[q]! - points[p]!;
        const dy = points[q + 1]! - points[p + 1]!;
        const dz = points[q + 2]! - points[p + 2]!;
        const steps = Math.ceil(Math.sqrt(dx * dx + dy * dy + dz * dz) / STRIDE) || 1;
        let last = -1;
        for (let s = 0; s <= steps; s++) {
          const u = s / steps;
          const key =
            (box(points[p]! + dx * u) * ACROSS + box(points[p + 1]! + dy * u)) * ACROSS +
            box(points[p + 2]! + dz * u);
          if (key === last) continue;
          last = key;
          next.push(heads[key]!);
          heads[key] = from.length;
          from.push(i);
          to.push(q / 3);
          on.push(plate);
        }
      }
    }
    return { heads, next, from, to, on };
  }
}

/** Sides of coasts in boxes: the first in each box, and for each side the next in the same one. */
interface Sides {
  readonly heads: Int32Array;
  readonly next: readonly number[];
  /** The two corners of each, and the plate it is on. */
  readonly from: readonly number[];
  readonly to: readonly number[];
  readonly on: readonly number[];
}

const box = (x: number): number => Math.floor((x + 1) / BOX) + 1;
