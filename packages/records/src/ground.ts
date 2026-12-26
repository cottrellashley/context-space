/** Places on the ground and in space. */
export type LonLat = readonly [lon: number, lat: number];
export type Metres = readonly [x: number, y: number, z: number];

export const EARTH = 6.371e6;
export const LIGHT_YEAR = 9.4607e15;
export const AU = 1.495978707e11;
export const UNIT = { metres: 1, kilometres: 1e3, au: AU, 'light-years': LIGHT_YEAR } as const;
export type Unit = keyof typeof UNIT;
const rad = Math.PI / 180;

/** x to longitude 0 on the equator, z to the north. For the sky, x to the spring point and z to the north. */
export const toward = ([lon, lat]: LonLat): Metres => [
  Math.cos(lat * rad) * Math.cos(lon * rad),
  Math.cos(lat * rad) * Math.sin(lon * rad),
  Math.sin(lat * rad),
];
const lonLat = (v: Metres): LonLat => [
  Math.atan2(v[1], v[0]) / rad,
  Math.atan2(v[2], Math.hypot(v[0], v[1])) / rad,
];
const angle = (a: Metres, b: Metres): number =>
  2 * Math.asin(Math.min(1, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 2));

/** The shortest way over the ground, in metres. */
export const apart = (a: LonLat, b: LonLat): number => angle(toward(a), toward(b)) * EARTH;

export function between(a: LonLat, b: LonLat, u: number): LonLat {
  const [p, q] = [toward(a), toward(b)];
  const w = angle(p, q);
  if (w < 1e-9) return a;
  const [k, l] = [Math.sin((1 - u) * w) / Math.sin(w), Math.sin(u * w) / Math.sin(w)];
  return lonLat([p[0] * k + q[0] * l, p[1] * k + q[1] * l, p[2] * k + q[2] * l]);
}

/** A way over the ground: its corners, and how far along each one is. */
export interface Line {
  readonly points: readonly LonLat[];
  readonly run: readonly number[];
}
export function lineOf(corners: readonly LonLat[], each = 1.2e5): Line {
  const points: LonLat[] = [corners[0]!];
  const run = [0];
  for (let i = 1; i < corners.length; i++) {
    const [a, b] = [corners[i - 1]!, corners[i]!];
    const d = apart(a, b);
    const n = Math.max(1, Math.ceil(d / each));
    const sum = run.at(-1)!;
    for (let j = 1; j <= n; j++) {
      points.push(between(a, b, j / n));
      run.push(sum + (d * j) / n);
    }
  }
  return { points, run };
}
export function along({ points, run }: Line, u: number): LonLat {
  const d = u * run.at(-1)!;
  let i = 1;
  while (i < run.length - 1 && run[i]! < d) i++;
  const [a, b] = [run[i - 1] ?? 0, run[i] ?? 0];
  return b > a
    ? between(points[i - 1]!, points[i]!, Math.min(1, Math.max(0, (d - a) / (b - a))))
    : points[0]!;
}

/** A path round the Sun, with its angles in degrees against the plane of the Earth's orbit. */
export interface Orbit {
  /** Half of its long way, and how far it is from a circle: 0 is one, near 1 is very long and thin. */
  readonly half: number;
  readonly unit?: Unit;
  readonly stretch: number;
  readonly tilt: number;
  readonly node: number;
  readonly turn: number;
  /** In years. */
  readonly period: number;
  /** A date when it was nearest to the Sun. */
  readonly closest: string;
}
const TILT = 23.4393 * rad;
/** A place on an orbit in metres from the Sun, in the directions of the sky. `E` is the eccentric anomaly. */
export function onOrbit(o: Orbit, E: number): Metres {
  const a = o.half * UNIT[o.unit ?? 'au'];
  const [x, y] = [a * (Math.cos(E) - o.stretch), a * Math.sqrt(1 - o.stretch ** 2) * Math.sin(E)];
  const [w, i, k] = [o.turn * rad, o.tilt * rad, o.node * rad];
  const [cw, sw, ci, si] = [Math.cos(w), Math.sin(w), Math.cos(i), Math.sin(i)];
  const [ck, sk] = [Math.cos(k), Math.sin(k)];
  const X = (ck * cw - sk * sw * ci) * x + (-ck * sw - sk * cw * ci) * y;
  const Y = (sk * cw + ck * sw * ci) * x + (-sk * sw + ck * cw * ci) * y;
  const Z = sw * si * x + cw * si * y;
  return [X, Y * Math.cos(TILT) - Z * Math.sin(TILT), Y * Math.sin(TILT) + Z * Math.cos(TILT)];
}
/** Where on its orbit a body is, by Kepler's law, some years after it was nearest to the Sun. */
export function orbitAt(o: Orbit, since: number): Metres {
  const M = ((((since / o.period) % 1) + 1.5) % 1) * 2 * Math.PI - Math.PI;
  let E = o.stretch > 0.8 ? Math.sign(M) * 2.8 : M;
  for (let i = 0; i < 80; i++) {
    const d = (E - o.stretch * Math.sin(E) - M) / (1 - o.stretch * Math.cos(E));
    E -= Math.max(-1, Math.min(1, d));
    if (Math.abs(d) < 1e-12) break;
  }
  return onOrbit(o, E);
}
