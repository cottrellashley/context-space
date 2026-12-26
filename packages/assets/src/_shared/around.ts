import { clamp, cross, hills, type Rings, unit, type Vec } from '@hkp/engine';

const edge = hills(77);

/**
 * A ring about a place of a globe, so many radians from it, and uneven by a share of that. The rings that were there before are
 * kept, so clear them first if they are not wanted.
 */
export function around(rings: Rings, middle: Vec, far: number, uneven: number, corners: number): Rings {
  const side = unit(cross(Math.abs(middle[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0], middle));
  const up = cross(middle, side);
  for (let i = 0; i < corners; i++) {
    const a = (i / corners) * 2 * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const reach = clamp(far * (1 + uneven * edge(c * 2.2 + 5, s * 2.2, far * 0.6)), 0.001, Math.PI - 0.001);
    const [p, q] = [Math.sin(reach), Math.cos(reach)];
    rings.push(
      middle[0] * q + (side[0] * c + up[0] * s) * p,
      middle[1] * q + (side[1] * c + up[1] * s) * p,
      middle[2] * q + (side[2] * c + up[2] * s) * p,
    );
  }
  rings.close();
  return rings;
}
