import { dot, type Mat, type Vec } from '@hkp/solid';
import { R } from './ground.ts';
import type { Values } from './painter.ts';
import { middle, side, type Tile } from './tiles.ts';

/** The highest that any ground is, in metres. */
const TALLEST = 6500;
export interface Seen {
  /** Where the eye is from the middle of the Earth, in the Earth's own directions. */
  readonly eye: Vec;
  readonly view: Mat;
  /** How far to each side the eye sees, as the tangent of the angle: left, right, down, up. */
  readonly sides: readonly [number, number, number, number];
  /** A piece is cut in four when it is nearer than this many times its own side. */
  readonly keen: number;
}
/** The lowest and the highest ground in each piece, once it has been made. */
export const span = new Map<string, readonly [number, number]>();
const middles = new Map<string, Vec>();
const middleOf = (t: Tile): Vec => {
  let m = middles.get(t.key);
  if (!m) {
    if (middles.size > 9000) middles.clear();
    m = middle(t);
    middles.set(t.key, m);
  }
  return m;
};
export const tile = (face: number, level: number, x: number, y: number): Tile => ({
  key: `${face}/${level}/${x}/${y}`,
  face,
  level,
  x,
  y,
});
/** No smaller piece than this: about twenty metres along its side. */
export const DEEPEST = 19;

/** The pieces of ground to draw for an eye, and those that should be made ready. */
export function pieces(
  seen: Seen,
  has: (key: string) => boolean,
): { draw: [Tile, number][]; want: [Tile, number][] } {
  const draw: [Tile, number][] = [];
  const want: [Tile, number][] = [];
  const { eye, view, sides, keen } = seen;
  const far = Math.hypot(...eye);
  const high = Math.max(far, R + 1);
  const beyond = Math.acos(R / high) + Math.acos(R / (R + TALLEST));
  const [l, r, d, u] = sides;
  const planes = (
    [
      [1, 0, l],
      [-1, 0, r],
      [0, 1, d],
      [0, -1, u],
    ] as const
  ).map(([a, b, t]) => {
    const s = 1 / Math.hypot(1, t);
    return [a * s, b * s, t * (a + b) * s] as const;
  });
  const visit = (t: Tile, about: readonly [number, number]): void => {
    const [lo, hi] = span.get(t.key) ?? about;
    const rise = R + (lo + hi) / 2;
    const m = middleOf(t);
    const s = side(t.level);
    const wide = s * 0.74 + (hi - lo) / 2;
    const o: Vec = [m[0] * rise - eye[0], m[1] * rise - eye[1], m[2] * rise - eye[2]];
    if (t.level > 1) {
      const angle = Math.acos(Math.max(-1, Math.min(1, dot(m, eye) / far)));
      if (angle > beyond + (s * 0.74) / R) return;
      const v: Vec = [
        view[0] * o[0] + view[1] * o[1] + view[2] * o[2],
        view[3] * o[0] + view[4] * o[1] + view[5] * o[2],
        view[6] * o[0] + view[7] * o[1] + view[8] * o[2],
      ];
      if (planes.some((p) => p[0] * v[0] + p[1] * v[1] + p[2] * v[2] < -wide)) return;
    }
    const near = Math.max(0, Math.hypot(...o) - wide);
    const split = t.level < 1 || (t.level < DEEPEST && near < keen * s);
    if (split) {
      const kids = [0, 1, 2, 3].map((i) => tile(t.face, t.level + 1, t.x * 2 + (i & 1), t.y * 2 + (i >> 1)));
      const missing = kids.filter((k) => !has(k.key));
      if (!missing.length || t.level < 1) {
        for (const k of kids) visit(k, [lo, hi]);
        return;
      }
      for (const k of missing) want.push([k, near / s + t.level * 0.02]);
    }
    if (has(t.key)) draw.push([t, near]);
    else want.push([t, -1]);
  };
  for (let f = 0; f < 6; f++) visit(tile(f, 0, 0, 0), [0, TALLEST]);
  return { draw, want };
}

/** What one piece needs to know about where it is. All of it is worked out in full before it is cut to short numbers. */
export function placed(t: Tile, seen: Seen, axes: { f: Vec; r: Vec; up: Vec }): Values {
  const m = middleOf(t);
  const o: Vec = [m[0] * R, m[1] * R, m[2] * R];
  const co = new Float32Array(36);
  for (let k = 0; k < 12; k++) {
    const c = 0.5 * 4 ** k * 8;
    for (let i = 0; i < 3; i++) co[k * 3 + i] = o[i as 0]! / c - Math.floor(o[i as 0]! / c);
  }
  const s = side(t.level);
  const wrap = 2 ** (Math.ceil(Math.log2(s)) + 4);
  return {
    mid: m,
    off: [o[0] - seen.eye[0], o[1] - seen.eye[1], o[2] - seen.eye[2]],
    co,
    c0: o[1] - Math.floor(o[1] / wrap) * wrap,
    reach: [seen.keen * s * 2, t.level > 1 ? 1 : 0],
    site: [dot(o, axes.f), dot(o, axes.r)],
  };
}
