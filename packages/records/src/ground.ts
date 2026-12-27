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
/** A way that turns gently through its corners, since a ship does not turn on a point. */
function eased(corners: readonly LonLat[]): readonly LonLat[] {
  if (corners.length < 3) return corners;
  const p = corners.map(toward);
  const out: LonLat[] = [corners[0]!];
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1]!, p[i]!];
    const far = angle(a, b);
    const [before, next] = [p[i - 2] ?? a, p[i + 1] ?? b];
    // each corner is passed in the direction from the one before it to the one after it, by the length of the piece
    const lean = (u: Metres, v: Metres): Metres => {
      const d: Metres = [v[0] - u[0], v[1] - u[1], v[2] - u[2]];
      const k = far / Math.max(1e-9, Math.hypot(...d));
      return [d[0] * k, d[1] * k, d[2] * k];
    };
    const [m, n] = [lean(before, b), lean(a, next)];
    const pieces = Math.max(1, Math.ceil((far * EARTH) / 1.2e5));
    for (let k = 1; k < pieces; k++) {
      const t = k / pieces;
      const [t2, t3] = [t * t, t * t * t];
      const at = (j: 0 | 1 | 2): number =>
        (2 * t3 - 3 * t2 + 1) * a[j] + (t3 - 2 * t2 + t) * m[j] + (3 * t2 - 2 * t3) * b[j] + (t3 - t2) * n[j];
      out.push(lonLat([at(0), at(1), at(2)]));
    }
    out.push(corners[i]!);
  }
  return out;
}
export function lineOf(places: readonly LonLat[], each = 1.2e5): Line {
  const corners = eased(places);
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

/** A path round the Sun or the Earth, with its angles in degrees against the plane of the Earth's orbit. */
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
  /** A date when it was nearest to what it goes round. */
  readonly closest: string;
}
const TILT = 23.4393 * rad;
/** A place on an orbit in metres from what it goes round, in the directions of the sky. `E` is the eccentric anomaly. */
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
/** Where on its orbit a body is, by Kepler's law, some years after it was nearest to what it goes round. */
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
