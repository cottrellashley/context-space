import type { Room } from './grades.ts';
import { COPY, type Many } from './parts.ts';
import { after, type Mat, turned, type Vec } from './space.ts';

/** From where a thing is looked at. All measures are pixels of the page. */
export interface Sight {
  /** Where its middle stands on the page. */
  readonly at: readonly number[];
  readonly page: readonly [wide: number, tall: number];
  /** How large one of its units is there. */
  readonly px: number;
  readonly turn: Mat;
  /** How far the eye is from its middle. */
  readonly far: number;
  /** The reader can go into it. Then what comes so close that it dissolves need not be drawn. */
  readonly into: boolean;
  /** How many pixels of the screen are one of the page. */
  readonly dpr: number;
}
/** The room that a shape takes up, and how far each of its grades is off, the finest first. */
export interface Fine extends Room {
  readonly offs: readonly number[];
}
/** Copies one after another that are drawn in the same grade. */
export interface Run {
  readonly grade: number;
  readonly from: number;
  readonly count: number;
}

/** A coarser grade is taken when it is off by less than this, in pixels of the screen, and kept until it is off by more. */
const TAKEN = 0.35;
const KEPT = 0.5;
/** What is smaller than this on the screen is not drawn. */
const SPECK = 0.25;
/** How near a thing can come before it is gone, against how far the eye is from the middle. The same as in the shaders. */
const GONE = 0.84;
/** Without going into it nothing comes nearer than this. */
const NEAR = 0.12;
/** The outline stands out by so many pixels. */
const RIM = 3;
/** Fewer copies than this are not worth a grade of their own. */
const FEW = 5;
const BINS = 16;

/** The grade in which a thing is drawn when one of its units is `seen` pixels large. */
function gradeOf(offs: readonly number[], seen: number, was: number): number {
  let taken = 0;
  let kept = 0;
  for (let g = 1; g < offs.length && offs[g]! * seen < KEPT; g++) {
    kept = g;
    if (offs[g]! * seen < TAKEN) taken = g;
  }
  return Math.min(kept, Math.max(taken, was));
}

const ONE: Many = { key: '', version: 0, data: Float32Array.of(0, 0, 0, 1, 0, 0, 0, 1), count: 1 };

/** Finds which of many copies are on the page, and how finely each has to be drawn. */
export class Sorter {
  /** The copies that are seen, those of one grade together and the nearest of them first. */
  data = new Float32Array(256 * COPY);
  #grade = new Uint8Array(256);
  #deep = new Float32Array(256);

  /** Whether a single thing is on the page, and in which grade: -1 if it is not to be seen. */
  one(where: Vec, own: Mat, size: Vec, fine: Fine, sight: Sight): number {
    return this.sort(ONE, where, own, size, fine, sight)[0]?.grade ?? -1;
  }

  /**
   * `own` turns the copies before they are put at `where`, and each is as large as `size` says and as it says itself.
   * `was` has the grade that each of them had before, and is changed.
   */
  sort(many: Many, where: Vec, own: Mat, size: Vec, fine: Fine, sight: Sight, was?: Uint8Array): Run[] {
    const { data, count } = many;
    if (this.#grade.length < count) {
      const room = Math.max(count, this.#grade.length * 2);
      this.data = new Float32Array(room * COPY);
      this.#grade = new Uint8Array(room);
      this.#deep = new Float32Array(room);
    }
    const { px, far, into } = sight;
    const left = sight.at[0]!;
    const top = sight.at[1]!;
    const right = sight.page[0] - left;
    const low = sight.page[1] - top;
    const ll = Math.hypot(far, left);
    const lr = Math.hypot(far, right);
    const lt = Math.hypot(far, top);
    const lb = Math.hypot(far, low);
    const [xx, xy, xz, yx, yy, yz, zx, zy, zz] = after(sight.turn, own).map((v) => v * px) as unknown as Mat;
    const [wx, wy, wz] = turned(sight.turn, where).map((v) => v * px) as unknown as Vec;
    const large = Math.max(size[0], size[1], size[2]);
    const reach = large * fine.reach * px;
    const scale = large * px * sight.dpr * far;
    const nearest = (into ? 1 - GONE : NEAR) * far;
    // a thing that is long or flat is told by its box, and any other by the ball around it
    const { middle, half } = fine;
    const [bx, by, bz] = [half[0] * size[0], half[1] * size[1], half[2] * size[2]];
    const [cx, cy, cz] = [middle[0] * size[0], middle[1] * size[1], middle[2] * size[2]];
    const slim = Math.min(bx, by, bz) < 0.45 * large * fine.reach;
    const grade = this.#grade;
    const deep = this.#deep;
    const { offs } = fine;
    const each = new Array<number>(offs.length).fill(0);
    let least = Number.POSITIVE_INFINITY;
    let most = Number.NEGATIVE_INFINITY;
    for (let i = 0; i < count; i++) {
      const k = i * COPY;
      const w = data[k + 3]!;
      const a = data[k]!;
      const b = data[k + 1]!;
      const c = data[k + 2]!;
      grade[i] = 255;
      const r = reach * w;
      const d = far - (zx * a + zy * b + zz * c + wz);
      if (into && d + r < nearest) continue;
      const x = (xx * a + xy * b + xz * c + wx) * far;
      const rim = RIM * Math.max(1, d / far);
      const out = -(r + rim);
      if (x + left * d < out * ll || right * d - x < out * lr) continue;
      const y = (yx * a + yy * b + yz * c + wy) * far;
      if (top * d - y < out * lt || low * d + y < out * lb) continue;
      let near = d - r;
      if (slim) {
        const qx = data[k + 4]!;
        const qy = data[k + 5]!;
        const qz = data[k + 6]!;
        const qw = data[k + 7]!;
        // where the middle of its box is on the page, and how far the box goes from there along each of its own ways
        let [mx, my, md] = [x, y, d];
        let [el, er, et, eb, ez] = [0, 0, 0, 0, 0];
        for (let n = 0; n < 3; n++) {
          const ux =
            n === 0
              ? 1 - 2 * (qy * qy + qz * qz)
              : n === 1
                ? 2 * (qx * qy - qw * qz)
                : 2 * (qx * qz + qw * qy);
          const uy =
            n === 0
              ? 2 * (qx * qy + qw * qz)
              : n === 1
                ? 1 - 2 * (qx * qx + qz * qz)
                : 2 * (qy * qz - qw * qx);
          const uz =
            n === 0
              ? 2 * (qx * qz - qw * qy)
              : n === 1
                ? 2 * (qy * qz + qw * qx)
                : 1 - 2 * (qx * qx + qy * qy);
          const vx = (xx * ux + xy * uy + xz * uz) * w * far;
          const vy = (yx * ux + yy * uy + yz * uz) * w * far;
          const vz = (zx * ux + zy * uy + zz * uz) * w;
          const m = n === 0 ? cx : n === 1 ? cy : cz;
          const h = n === 0 ? bx : n === 1 ? by : bz;
          mx += vx * m;
          my += vy * m;
          md -= vz * m;
          el += Math.abs(vx - left * vz) * h;
          er += Math.abs(vx + right * vz) * h;
          et += Math.abs(vy + top * vz) * h;
          eb += Math.abs(vy - low * vz) * h;
          ez += Math.abs(vz) * h;
        }
        if (into && md + ez < nearest) continue;
        if (mx + left * md < -el - rim * ll || right * md - mx < -er - rim * lr) continue;
        if (top * md - my < -et - rim * lt || low * md + my < -eb - rim * lb) continue;
        near = md - ez;
      }
      const seen = (scale * w) / Math.max(near, nearest);
      if (seen * fine.reach < SPECK) continue;
      const g = offs.length > 1 ? gradeOf(offs, seen, was ? was[i]! : 0) : 0;
      if (was) was[i] = g;
      grade[i] = g;
      each[g]!++;
      // it is kept in fewer bits, and has to be compared with those
      deep[i] = d;
      least = Math.min(least, deep[i]!);
      most = Math.max(most, deep[i]!);
    }
    // a few copies go with those of the next finer grade
    const to = each.map((_, g) => g);
    for (let g = offs.length - 1; g > 0; g--) {
      if (!each[g] || each[g]! >= FEW) continue;
      let f = g - 1;
      while (f > 0 && !each[f]) f--;
      if (!each[f]) continue;
      to[g] = f;
      each[f]! += each[g]!;
      each[g] = 0;
    }
    for (let g = 0; g < to.length; g++) while (to[to[g]!] !== to[g]) to[g] = to[to[g]!]!;
    // the nearest first, so that what they hide need not be coloured
    const bins = new Uint32Array(offs.length * BINS + 1);
    const step = (BINS - 0.01) / Math.max(1e-6, most - least);
    for (let i = 0; i < count; i++)
      if (grade[i] !== 255) bins[to[grade[i]!]! * BINS + Math.floor((deep[i]! - least) * step) + 1]!++;
    for (let b = 1; b < bins.length; b++) bins[b]! += bins[b - 1]!;
    const runs: Run[] = [];
    each.forEach((n, g) => {
      if (n) runs.push({ grade: g, from: bins[g * BINS]!, count: n });
    });
    for (let i = 0; i < count; i++) {
      if (grade[i] === 255) continue;
      const b = to[grade[i]!]! * BINS + Math.floor((deep[i]! - least) * step);
      const at = bins[b]!++ * COPY;
      const k = i * COPY;
      for (let a = 0; a < COPY; a++) this.data[at + a] = data[k + a]!;
    }
    return runs;
  }
}
