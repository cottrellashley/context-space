import { EARTH, lay, size, unlay, type V3 } from './view.ts';

/** Cells along each side of a piece of the net. */
export const CELLS = 96;
/** A piece is split when it is nearer than this many times half its width. */
const REACH = 2.6;
const ROOT = 128 * 2 ** 18;
const LEAST = 6;

/** The corners of one piece, and the triangles between them. With a `skip` only every so many corners are used. */
export function piece(skip = 1) {
  const n = CELLS + 1;
  const at = new Float32Array(n * n * 2);
  const three = new Uint32Array((CELLS / skip) ** 2 * 6);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      at[(y * n + x) * 2] = x / CELLS;
      at[(y * n + x) * 2 + 1] = y / CELLS;
    }
  let i = 0;
  for (let y = 0; y < CELLS; y += skip)
    for (let x = 0; x < CELLS; x += skip) {
      const a = y * n + x;
      const [r, u] = [skip, skip * n];
      // the long side changes from cell to cell, so that a cell folds cleanly into the next coarser one
      const c =
        ((x + y) / skip) % 2 === 0
          ? [a, a + r, a + u + r, a, a + u + r, a + u]
          : [a, a + r, a + u, a + r, a + u + r, a + u];
      for (const v of c) three[i++] = v;
    }
  return { at, three };
}

/** The pieces of ground to draw for an eye: small ones near it, and large ones far away. */
export function pieces(eye: V3, planes: V3[], out: Float32Array): number {
  const q = unlay(eye);
  const horizon = Math.sqrt(Math.max(0, 2 * EARTH * Math.max(q.h, 0) + q.h * q.h)) + 260_000;
  let count = 0;
  const walk = (x: number, y: number, wide: number) => {
    const nx = Math.min(Math.max(q.x, x), x + wide);
    const ny = Math.min(Math.max(q.y, y), y + wide);
    if (Math.hypot(nx, ny) > Math.PI * EARTH * 0.98) return;
    const near = lay(nx, ny, 0);
    const d = size([near[0] - eye[0], near[1] - eye[1], near[2] - eye[2]]);
    const middle = lay(x + wide / 2, y + wide / 2, 0);
    const e: V3 = [middle[0] - eye[0], middle[1] - eye[1], middle[2] - eye[2]];
    const tall = Math.min(wide, 6000) + 80;
    if (wide < 5e6) {
      const r = wide * 0.72 + tall;
      if (size(e) - r > horizon) return;
      for (const p of planes) if (p[0] * e[0] + p[1] * e[1] + p[2] * e[2] < -r) return;
    }
    const half = wide / 2;
    if (wide > LEAST && d < half * REACH) {
      walk(x, y, half);
      walk(x + half, y, half);
      walk(x, y + half, half);
      walk(x + half, y + half, half);
      return;
    }
    if (count * 4 + 4 > out.length) return;
    out.set([x, y, wide, wide * REACH], count * 4);
    count++;
  };
  walk(-ROOT, -ROOT, ROOT * 2);
  return count;
}
