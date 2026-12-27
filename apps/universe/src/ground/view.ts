import type { Look } from '@hkp/grow';
import type { Mat, Vec } from '@hkp/solid';

/** How somebody looks at the ground round a spot. */
export interface Stand {
  /** Where the eye is, in metres east, up and south of the ground at the spot. */
  readonly eye: Vec;
  /** The ways of the eye, one after the other: to its right, up, and back. */
  readonly view: Mat;
  readonly lens: readonly [number, number, number, number];
  readonly focal: number;
  /** How far it is from what it looks at, in metres. */
  readonly high: number;
}
/** How far one can see through the air, in metres. It is further from higher up. */
export function airOf({ view, high }: Pick<Stand, 'view' | 'high'>): number {
  const over = Math.max(high * 0.02, view[7] * high);
  return 1100 + 26 * over + Math.sqrt(over) * 260;
}
/** What of the land can be in the picture, and how finely it can be told apart. */
export function seenFrom(o: Stand): Pick<Look, 'eye' | 'fine' | 'reach' | 'sees'> {
  const { eye, view: V, lens, focal } = o;
  // the point that is looked at is not always in the middle of the page, so it goes by the corner furthest from it
  const [lx, ly, mx, my] = lens;
  const slack = Math.hypot((1 + Math.abs(mx)) / lx, (1 + Math.abs(my)) / ly) + 0.12;
  return {
    eye: [eye[0], -eye[2], eye[1]],
    fine: 1 / focal,
    // the air hides what is further off than this, so nothing is grown there
    reach: Math.min(3e5, airOf(o) * 5 + 4000),
    sees: (p, wide) => {
      // the ground at the spot is always wanted, because how high the eye goes is measured from it
      if (Math.hypot(p[0], p[1]) < wide) return true;
      const d: Vec = [p[0] - eye[0], p[2] - eye[1], -p[1] - eye[2]];
      const along = (r: number): number => V[r]! * d[0] + V[r + 1]! * d[1] + V[r + 2]! * d[2];
      const z = along(6);
      return z < wide && Math.hypot(along(0), along(3)) - wide * 1.5 < Math.max(0, -z) * slack;
    },
  };
}
/** The ways of an eye that looks north, and is tipped up by so much from looking straight down. */
export function tipped(by: number): Mat {
  const [s, c] = [Math.sin(by), Math.cos(by)];
  return [1, 0, 0, 0, s, -c, 0, c, s];
}
