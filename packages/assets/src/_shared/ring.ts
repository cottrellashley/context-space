import type { Trace } from '@hkp/engine';
import type { Dot } from './marks.ts';

/** From one point to the next: how far it is, and the square root of that. */
const apart = ([ax, ay]: Dot, [bx, by]: Dot): readonly [far: number, root: number] => {
  const far = Math.max(Math.hypot(bx - ax, by - ay), 1e-9);
  return [far, Math.sqrt(far)];
};

/**
 * A smooth outline through points that are not equally far apart, as they are round a hand or a foot. `flow` swings out
 * where a short stretch follows a long one. This does not, because it gives a short stretch less time than a long one.
 */
export const ring =
  (points: readonly Dot[]): Trace =>
  (to) => {
    const at = (i: number): Dot => points[(i + points.length) % points.length]!;
    to.moveTo(...at(0));
    for (let i = 0; i < points.length; i++) {
      const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      const [[ab, s], [bc, t], [cd, u]] = [apart(a, b), apart(b, c), apart(c, d)];
      const [out, back] = [2 * ab + 3 * s * t + bc, 2 * cd + 3 * u * t + bc];
      const [by, over] = [3 * s * (s + t), 3 * u * (u + t)];
      to.bezierCurveTo(
        (ab * c[0] - bc * a[0] + out * b[0]) / by,
        (ab * c[1] - bc * a[1] + out * b[1]) / by,
        (cd * b[0] - bc * d[0] + back * c[0]) / over,
        (cd * b[1] - bc * d[1] + back * c[1]) / over,
        ...c,
      );
    }
    to.closePath();
  };
