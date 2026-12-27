/** A pendulum without friction, worked out exactly for any height of swing, and over the top as well. */

/** The three functions of Jacobi at `u`, for the part `m` = k². By the falling steps of Landen. */
export function jacobi(u: number, m: number): readonly [sn: number, cn: number, dn: number] {
  if (m < 1e-12) return [Math.sin(u), Math.cos(u), 1];
  if (m > 1 - 1e-12) return [Math.tanh(u), 1 / Math.cosh(u), 1 / Math.cosh(u)];
  const [a, c] = [[1], [Math.sqrt(m)]];
  let b = Math.sqrt(1 - m);
  let n = 0;
  while (Math.abs(c[n]!) > 1e-15 && n < 12) {
    const [an, bn] = [a[n]!, b];
    a.push((an + bn) / 2);
    c.push((an - bn) / 2);
    b = Math.sqrt(an * bn);
    n++;
  }
  let phi = 2 ** n * a[n]! * u;
  for (let i = n; i > 0; i--) phi = (phi + Math.asin((c[i]! / a[i]!) * Math.sin(phi))) / 2;
  const sn = Math.sin(phi);
  return [sn, Math.cos(phi), Math.sqrt(1 - m * sn * sn)];
}
/** A quarter of the way round, as Gauss found it. */
export function quarter(m: number): number {
  let [a, b] = [1, Math.sqrt(1 - m)];
  for (let i = 0; i < 40 && Math.abs(a - b) > 1e-15 * a; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)];
  return Math.PI / (2 * a);
}
/** How far along `phi` is, by Carlson's form. For angles up to a quarter turn either way. */
export function along(phi: number, m: number): number {
  const s = Math.sin(phi);
  let [x, y, z] = [Math.cos(phi) ** 2, 1 - m * s * s, 1];
  for (let i = 0; i < 40; i++) {
    const l = Math.sqrt(x * y) + Math.sqrt(y * z) + Math.sqrt(z * x);
    [x, y, z] = [(x + l) / 4, (y + l) / 4, (z + l) / 4];
    if (Math.max(Math.abs(x - y), Math.abs(y - z)) < 1e-12 * z) break;
  }
  return s / Math.sqrt((x + y + z) / 3);
}

export interface Swing {
  /** The root of gravity over length, in turns of the angle for each second. */
  readonly root: number;
  /** The square of the sine of half the greatest angle. More than 1 when it goes over the top. */
  readonly part: number;
  /** Where in its swing it is at the time 0. */
  readonly from: number;
  /** Which way it goes round, if it goes over the top. */
  readonly way: 1 | -1;
}
/** The swing of a pendulum that is at an angle and has a speed, at the time `t`. */
export function swingFrom(root: number, angle: number, speed: number, t: number): Swing {
  const half = Math.sin(angle / 2);
  const part = Math.min(4, Math.max(1e-10, half * half + (speed / (2 * root)) ** 2));
  const way = speed < 0 ? -1 : 1;
  if (part >= 1) {
    const turned = Math.atan2(Math.sin(angle / 2), Math.cos(angle / 2));
    return { root, part, way, from: along(way * turned, 1 / part) - Math.sqrt(part) * root * t };
  }
  const up = along(Math.asin(Math.max(-1, Math.min(1, half / Math.sqrt(part)))), part);
  return { root, part, way: 1, from: (speed < 0 ? 2 * quarter(part) - up : up) - root * t };
}
/** The angle from hanging straight down, and how fast it changes. */
export function swingAt(
  { root, part, from, way }: Swing,
  t: number,
): readonly [angle: number, speed: number] {
  if (part >= 1) {
    const [sn, cn, dn] = jacobi(Math.sqrt(part) * root * t + from, 1 / part);
    return [way * 2 * Math.atan2(sn, cn), way * 2 * Math.sqrt(part) * root * dn];
  }
  const k = Math.sqrt(part);
  const [sn, cn] = jacobi(root * t + from, part);
  return [2 * Math.asin(k * sn), 2 * k * root * cn];
}
/** Seconds for there and back, or for once round. */
export const lasts = ({ root, part }: Swing): number =>
  part >= 1 ? (2 * quarter(1 / part)) / (Math.sqrt(part) * root) : (4 * quarter(part)) / root;
