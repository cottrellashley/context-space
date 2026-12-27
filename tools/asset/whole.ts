import type { Built } from '../../content/forms/built/yard.ts';

/**
 * The sides of a thing, as somebody stands who looks out of its front. The front is where `facing` points. What it stands
 * on is not a side: nobody ever sees it from below.
 */
export const SIDES = ['front', 'back', 'left', 'right', 'top'] as const;
export type Side = (typeof SIDES)[number];

/** From where each side is seen: which way that is, and which two ways lie across. x is the front, y the left, z is up. */
const FROM: Record<Side, readonly [axis: 0 | 1 | 2, sign: 1 | -1, across: 0 | 1 | 2, up: 0 | 1 | 2]> = {
  front: [0, 1, 1, 2],
  back: [0, -1, 1, 2],
  left: [1, 1, 0, 2],
  right: [1, -1, 0, 2],
  top: [2, 1, 0, 1],
};

const FINE = 240;

/**
 * How much of what is seen from each side is the inside of a face, 0 to 1. A closed thing shows only outsides. Where a wall
 * is missing one looks through the hole at the inside of the wall behind it.
 */
export function holes(b: Built, row: number): Record<Side, number> {
  const places = new Float32Array((b.corners.length / 8) * 3);
  for (let i = 0; i < places.length / 3; i++) {
    const at = b.corners[i * 8 + 7]! * row;
    for (let k = 0; k < 3; k++) places[i * 3 + k] = b.corners[i * 8 + k]! + b.rows[at + k]!;
  }
  const low = [1e9, 1e9, 1e9];
  const high = [-1e9, -1e9, -1e9];
  for (const [i, v] of places.entries()) {
    low[i % 3] = Math.min(low[i % 3]!, v);
    high[i % 3] = Math.max(high[i % 3]!, v);
  }
  const share = {} as Record<Side, number>;
  for (const side of SIDES) {
    const [axis, sign, across, up] = FROM[side];
    const nearest = new Float32Array(FINE * FINE).fill(-1e9);
    const inside = new Uint8Array(FINE * FINE);
    const [wide, tall] = [high[across]! - low[across]!, high[up]! - low[up]!];
    // which way round a face goes when its outside is seen
    const turn = sign * ((across + 1) % 3 === up ? 1 : -1);
    for (let i = 0; i < b.threes.length; i += 3) {
      const p = [0, 1, 2].map((j) => {
        const c = b.threes[i + j]! * 3;
        return [
          ((places[c + across]! - low[across]!) / wide) * FINE,
          ((places[c + up]! - low[up]!) / tall) * FINE,
          places[c + axis]! * sign,
        ] as const;
      }) as [Spot, Spot, Spot];
      const [q, r, s] = p;
      const area = (r[0] - q[0]) * (s[1] - q[1]) - (r[1] - q[1]) * (s[0] - q[0]);
      if (Math.abs(area) < 1e-9) continue;
      const first = (k: 0 | 1) => Math.max(0, Math.ceil(Math.min(q[k], r[k], s[k]) - 0.5));
      const last = (k: 0 | 1) => Math.min(FINE - 1, Math.floor(Math.max(q[k], r[k], s[k]) - 0.5));
      for (let y = first(1); y <= last(1); y++)
        for (let x = first(0); x <= last(0); x++) {
          const [cx, cy] = [x + 0.5, y + 0.5];
          const u = ((r[0] - cx) * (s[1] - cy) - (r[1] - cy) * (s[0] - cx)) / area;
          const v = ((s[0] - cx) * (q[1] - cy) - (s[1] - cy) * (q[0] - cx)) / area;
          const w = 1 - u - v;
          if (u < 0 || v < 0 || w < 0) continue;
          const z = u * q[2] + v * r[2] + w * s[2];
          const at = y * FINE + x;
          // where two faces lie in one place, the outside is what is seen
          const out = area * turn > 0;
          if (z > nearest[at]! + 1e-4 || (z > nearest[at]! - 1e-4 && out)) {
            nearest[at] = Math.max(z, nearest[at]!);
            inside[at] = out ? 0 : 1;
          }
        }
    }
    let [seen, wrong] = [0, 0];
    for (const [i, z] of nearest.entries()) {
      if (z < -1e8) continue;
      seen++;
      wrong += inside[i]!;
    }
    share[side] = seen ? wrong / seen : 1;
  }
  return share;
}

type Spot = readonly [number, number, number];
