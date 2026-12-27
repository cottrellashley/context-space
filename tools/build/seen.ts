/**
 * Which faces of a model can ever be seen from one side.
 *
 * The lines of sight run side by side, so this is a flat question: what lies over what. Every face is laid on a plane that
 * looks at the eye. A spot on a face is hidden for as long as something lies in front of it. If its part was there for
 * longer than that, the spot was seen at some time, and the face is kept.
 *
 * So nothing is missed between two dates. The stretches of time are taken off exactly, and no year is picked out.
 */
import type { Mesh, Stay, Vec3 } from '@hkp/contract';

const ALWAYS: readonly Stay[] = [{ from: Number.NEGATIVE_INFINITY, until: Number.POSITIVE_INFINITY }];
/** Hours, in years. What shows for less than this does not count. */
const SHORT = 3e-4;

export interface Asked {
  /** The way to the eye, in the axes of the model. Its length is 1. */
  readonly way: Vec3;
  /** How far apart the spots are that are asked for on a face, in the unit of the model. */
  readonly step: number;
  /** Something this much nearer to the eye may still be the same face. */
  readonly slack: number;
}

/** Marks in `seen` every face that shows from this side at some time. A face that is marked already is passed over. */
export const markSeen = (mesh: Mesh, seen: Uint8Array, { way, step, slack }: Asked): void => {
  const { at, faces, part, stays } = mesh;
  const all = faces.length / 3;
  // two directions across the line of sight
  const level = Math.hypot(way[0], way[1]);
  const u: Vec3 = level > 1e-6 ? [-way[1] / level, way[0] / level, 0] : [1, 0, 0];
  const v: Vec3 = [
    way[1] * u[2] - way[2] * u[1],
    way[2] * u[0] - way[0] * u[2],
    way[0] * u[1] - way[1] * u[0],
  ];

  // every face, once for each stay of its part, as the eye sees it: three corners with x, y and how near they are
  const staysOf = (face: number): readonly Stay[] =>
    part && stays ? stays[part[faces[face * 3]!]!]! : ALWAYS;
  let count = 0;
  for (let f = 0; f < all; f++) count += staysOf(f).length;
  const flat = new Float64Array(count * 9);
  const from = new Float64Array(count);
  const until = new Float64Array(count);
  const face = new Uint32Array(count);
  let n = 0;
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let f = 0; f < all; f++) {
    for (const stay of staysOf(f)) {
      for (let c = 0; c < 3; c++) {
        const i = faces[f * 3 + c]! * 3;
        let [x, y, z] = [at[i]!, at[i + 1]!, at[i + 2]!];
        const m = stay.moved;
        if (m) {
          [x, y, z] = [
            m[0]! * x + m[1]! * y + m[2]! * z + m[3]!,
            m[4]! * x + m[5]! * y + m[6]! * z + m[7]!,
            m[8]! * x + m[9]! * y + m[10]! * z + m[11]!,
          ];
        }
        const [a, b] = [x * u[0] + y * u[1] + z * u[2], x * v[0] + y * v[1] + z * v[2]];
        flat[n * 9 + c * 3] = a;
        flat[n * 9 + c * 3 + 1] = b;
        flat[n * 9 + c * 3 + 2] = x * way[0] + y * way[1] + z * way[2];
        x0 = Math.min(x0, a);
        x1 = Math.max(x1, a);
        y0 = Math.min(y0, b);
        y1 = Math.max(y1, b);
      }
      from[n] = stay.from;
      until[n] = stay.until;
      face[n++] = f;
    }
  }

  // a grid over the plane, so that a spot is held only against what lies near it
  const cell = Math.max(Math.sqrt(((x1 - x0) * (y1 - y0)) / Math.max(count, 1)) * 1.5, 1e-9);
  const wide = Math.max(1, Math.ceil((x1 - x0) / cell));
  const high = Math.max(1, Math.ceil((y1 - y0) / cell));
  const [cx, cy] = [
    (x: number) => Math.min(wide - 1, Math.max(0, Math.floor((x - x0) / cell))),
    (y: number) => Math.min(high - 1, Math.max(0, Math.floor((y - y0) / cell))),
  ];
  const starts = new Uint32Array(wide * high + 1);
  const each = (i: number, put: (c: number) => void): void => {
    const p = i * 9;
    const [ax, bx, dx, ay, by, dy] = [
      ...[flat[p]!, flat[p + 3]!, flat[p + 6]!],
      ...[flat[p + 1]!, flat[p + 4]!, flat[p + 7]!],
    ] as [number, number, number, number, number, number];
    const [l, r] = [cx(Math.min(ax, bx, dx)), cx(Math.max(ax, bx, dx))];
    const [t, d] = [cy(Math.min(ay, by, dy)), cy(Math.max(ay, by, dy))];
    for (let y = t; y <= d; y++) for (let x = l; x <= r; x++) put(y * wide + x);
  };
  for (let i = 0; i < count; i++) each(i, (c) => starts[c + 1]!++);
  for (let c = 0; c < wide * high; c++) starts[c + 1]! += starts[c]!;
  const list = new Uint32Array(starts[wide * high]!);
  const next = starts.slice();
  for (let i = 0; i < count; i++) each(i, (c) => (list[next[c]!++] = i));

  // the time that is still open at a spot
  const lo = new Float64Array(64);
  const hi = new Float64Array(64);
  const shows = (i: number, x: number, y: number, z: number): boolean => {
    let open = 1;
    lo[0] = from[i]!;
    hi[0] = until[i]!;
    const c = cy(y) * wide + cx(x);
    for (let k = starts[c]!; k < starts[c + 1]!; k++) {
      const j = list[k]!;
      if (until[j]! <= lo[0]! || from[j]! >= hi[open - 1]!) continue;
      const p = j * 9;
      const [ax, ay] = [flat[p]!, flat[p + 1]!];
      const [bx, by] = [flat[p + 3]! - ax, flat[p + 4]! - ay];
      const [dx, dy] = [flat[p + 6]! - ax, flat[p + 7]! - ay];
      const area = bx * dy - by * dx;
      if (Math.abs(area) < 1e-14) continue;
      const s = ((x - ax) * dy - (y - ay) * dx) / area;
      const t = (bx * (y - ay) - by * (x - ax)) / area;
      if (s < 0 || t < 0 || s + t > 1) continue;
      const near = flat[p + 2]! * (1 - s - t) + flat[p + 5]! * s + flat[p + 8]! * t;
      if (near <= z + slack) continue;
      // take its time off what is still open
      const [a, b] = [from[j]!, until[j]!];
      for (let q = open - 1; q >= 0; q--) {
        const [l, h] = [lo[q]!, hi[q]!];
        if (b <= l || a >= h) continue;
        const [before, after] = [a - l > SHORT, h - b > SHORT];
        if (before && after && open < 64) {
          for (let w = open; w > q + 1; w--) {
            lo[w] = lo[w - 1]!;
            hi[w] = hi[w - 1]!;
          }
          hi[q] = a;
          lo[q + 1] = b;
          hi[q + 1] = h;
          open++;
        } else if (before) hi[q] = a;
        else if (after) lo[q] = b;
        else {
          for (let w = q; w + 1 < open; w++) {
            lo[w] = lo[w + 1]!;
            hi[w] = hi[w + 1]!;
          }
          open--;
        }
      }
      if (open === 0) return false;
    }
    return true;
  };

  for (let i = 0; i < count; i++) {
    const f = face[i]!;
    if (seen[f] || until[i]! - from[i]! <= SHORT) continue;
    const p = i * 9;
    const [ax, ay, az] = [flat[p]!, flat[p + 1]!, flat[p + 2]!];
    const [bx, by, bz] = [flat[p + 3]! - ax, flat[p + 4]! - ay, flat[p + 5]! - az];
    const [dx, dy, dz] = [flat[p + 6]! - ax, flat[p + 7]! - ay, flat[p + 8]! - az];
    // a face that turns its back is never seen
    if (bx * dy - by * dx <= 0) continue;
    const long = Math.max(Math.hypot(bx, by), Math.hypot(dx, dy), Math.hypot(bx - dx, by - dy));
    const cuts = Math.max(1, Math.min(24, Math.ceil(long / step)));
    // the middles of the small triangles that the face is cut into, both the upright and the turned ones
    search: for (let a = 0; a < cuts; a++) {
      for (let b = 0; a + b < cuts; b++) {
        for (const third of a + b < cuts - 1 ? [1 / 3, 2 / 3] : [1 / 3]) {
          const [s, t] = [(a + third) / cuts, (b + third) / cuts];
          if (!shows(i, ax + bx * s + dx * t, ay + by * s + dy * t, az + bz * s + dz * t)) continue;
          seen[f] = 1;
          break search;
        }
      }
    }
  }
};
