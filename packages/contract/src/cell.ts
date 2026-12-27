/**
 * Tiles of a globe. A cube is put round the globe, and each of its six faces is cut in four, and each part in four
 * again. A tile is a face, a level, and its column and row. The faces, and the way a face is laid on the globe, are
 * those of Google's S2, so a tile here is a cell there.
 */
import type { Vec3 } from './place.ts';

export interface Cell {
  /** 0 to 5: the sides that look along x, y, z, -x, -y, -z. */
  readonly face: number;
  /** 0 is a whole face. Each level halves the side. */
  readonly level: number;
  readonly x: number;
  readonly y: number;
}

/** From 0..1 along a side to the plane of the face, so that tiles come out nearly the same size. */
export const bend = (s: number): number => (s >= 0.5 ? (4 * s * s - 1) / 3 : (1 - 4 * (1 - s) * (1 - s)) / 3);

export const unbend = (u: number): number =>
  u >= 0 ? 0.5 * Math.sqrt(1 + 3 * u) : 1 - 0.5 * Math.sqrt(1 - 3 * u);

/** The point of the cube at u, v of a face. It is not of length 1. */
export const onFace = (face: number, u: number, v: number): Vec3 => {
  switch (face) {
    case 0:
      return [1, u, v];
    case 1:
      return [-u, 1, v];
    case 2:
      return [-u, -v, 1];
    case 3:
      return [-1, -v, -u];
    case 4:
      return [v, -1, -u];
    default:
      return [v, u, -1];
  }
};

/** Straight up at a spot of a tile: `i` and `j` go from 0 to 1 across it. */
export const upIn = (c: Cell, i: number, j: number): Vec3 => {
  const n = 2 ** c.level;
  const [x, y, z] = onFace(c.face, bend((c.x + i) / n), bend((c.y + j) / n));
  const k = 1 / Math.hypot(x, y, z);
  return [x * k, y * k, z * k];
};

/** Which face a direction meets, and where on it. */
export const faceOf = (d: Vec3): readonly [face: number, u: number, v: number] => {
  const [x, y, z] = d;
  const [ax, ay, az] = [Math.abs(x), Math.abs(y), Math.abs(z)];
  if (ax >= ay && ax >= az) return x > 0 ? [0, y / x, z / x] : [3, z / x, y / x];
  if (ay >= az) return y > 0 ? [1, -x / y, z / y] : [4, z / y, -x / y];
  return z > 0 ? [2, -x / z, -y / z] : [5, -y / z, -x / z];
};

/** The tile of a level that a direction meets. */
export const cellAt = (d: Vec3, level: number): Cell => {
  const [face, u, v] = faceOf(d);
  const n = 2 ** level;
  const at = (w: number) => Math.min(n - 1, Math.max(0, Math.floor(unbend(w) * n)));
  return { face, level, x: at(u), y: at(v) };
};

export const parentOf = (c: Cell): Cell => ({
  face: c.face,
  level: c.level - 1,
  x: Math.floor(c.x / 2),
  y: Math.floor(c.y / 2),
});

export const childrenOf = (c: Cell): readonly Cell[] =>
  [0, 1, 2, 3].map((k) => ({
    face: c.face,
    level: c.level + 1,
    x: c.x * 2 + (k & 1),
    y: c.y * 2 + (k >> 1),
  }));

/** The name of a tile, as it stands in the name of a file: `3/7/80/21`. */
export const cellName = (c: Cell): string => `${c.face}/${c.level}/${c.x}/${c.y}`;

/** About how long the side of a tile is, as a share of the radius of the globe. */
export const sideOf = (level: number): number => 1.6 / 2 ** level;
