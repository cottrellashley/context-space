/** Where the eye is, and the sums that go with it. Metres; x is east, y is north and z is up at the middle. */

export type V3 = [number, number, number];
export const EARTH = 6_371_000;

export const add = (a: V3, b: V3, s = 1): V3 => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const size = (a: V3) => Math.hypot(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => {
  const n = size(a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};

/** The flat map laid on the globe, as `lay` does in the shader. */
export function lay(x: number, y: number, h: number): V3 {
  const r = Math.hypot(x, y);
  const a = r / EARTH;
  const s = r < 1e-6 ? 1 / EARTH : Math.sin(a) / r;
  const half = Math.sin(a / 2);
  return [x * s * (EARTH + h), y * s * (EARTH + h), h * Math.cos(a) - 2 * EARTH * half * half];
}

export function unlay(p: V3): { x: number; y: number; h: number } {
  const z = p[2] + EARTH;
  const s = Math.hypot(p[0], p[1]);
  const k = s < 1e-6 ? 0 : (Math.atan2(s, z) * EARTH) / s;
  const h = (dot(p, p) + 2 * p[2] * EARTH) / (Math.hypot(s, z) + EARTH);
  return { x: p[0] * k, y: p[1] * k, h };
}

/** Four by four, one column after another. */
export type M4 = Float64Array;

export function times(a: M4, b: M4): M4 {
  const o = new Float64Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r]! * b[c * 4 + k]!;
      o[c * 4 + r] = s;
    }
  return o;
}

/** From the eye's own axes to the screen. Near is 1 and endlessly far is 0, which keeps far things exact. */
export function lens(tall: number, shape: number, near: number, shake: readonly [number, number]): M4 {
  const f = 1 / Math.tan(tall / 2);
  const m = new Float64Array(16);
  m[0] = f / shape;
  m[5] = f;
  m[8] = -shake[0];
  m[9] = -shake[1];
  m[11] = -1;
  m[14] = near;
  return m;
}

export function unlens(m: M4): M4 {
  const o = new Float64Array(16);
  o[0] = 1 / m[0]!;
  o[5] = 1 / m[5]!;
  o[12] = m[8]! / m[0]!;
  o[13] = m[9]! / m[5]!;
  o[14] = -1;
  o[11] = 1 / m[14]!;
  return o;
}

/** Turns the axes of the world to those of the eye. */
export function turned(toward: V3, up: V3): M4 {
  const back = unit([-toward[0], -toward[1], -toward[2]]);
  const right = unit(cross(up, back));
  const top = cross(back, right);
  const m = new Float64Array(16);
  for (let i = 0; i < 3; i++) {
    m[i * 4] = right[i]!;
    m[i * 4 + 1] = top[i]!;
    m[i * 4 + 2] = back[i]!;
  }
  m[15] = 1;
  return m;
}

export function flipped(m: M4): M4 {
  const o = new Float64Array(16);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) o[r * 4 + c] = m[c * 4 + r]!;
  return o;
}

/** A straight look along the light, for the pictures of the shadows. Nearer the light is 1. */
export function along(light: V3, middle: V3, reach: number, deep: number, points: number): M4 {
  const t = turned([-light[0], -light[1], -light[2]], Math.abs(light[2]) > 0.95 ? [0, 1, 0] : [0, 0, 1]);
  const at = (r: number) => t[r]! * middle[0] + t[4 + r]! * middle[1] + t[8 + r]! * middle[2];
  // it moves by whole points, so the edges of shadows stand still
  const point = (2 * reach) / points;
  const x = Math.round(at(0) / point) * point;
  const y = Math.round(at(1) / point) * point;
  const o = new Float64Array(16);
  o[0] = 1 / reach;
  o[5] = 1 / reach;
  o[10] = 1 / deep;
  o[12] = -x / reach;
  o[13] = -y / reach;
  o[14] = 0.5 - at(2) / deep;
  o[15] = 1;
  return times(o, t);
}

/** From a place among the stars, by longitude and latitude along the path of the Sun, to where it stands in the sky. */
export function overhead(d: number, along: number, off: number, lon: number, lat: number): V3 {
  const rad = Math.PI / 180;
  const e = (23.439 - 0.00000036 * d) * rad;
  const [cl, sl, cb, sb] = [Math.cos(along), Math.sin(along), Math.cos(off), Math.sin(off)];
  const ra = Math.atan2(Math.cos(e) * sl * cb - Math.sin(e) * sb, cl * cb);
  const dec = Math.asin(Math.sin(e) * sl * cb + Math.cos(e) * sb);
  const hour = (280.46061837 + 360.98564736629 * d + lon) * rad - ra;
  const p = lat * rad;
  return [
    -Math.cos(dec) * Math.sin(hour),
    Math.sin(dec) * Math.cos(p) - Math.cos(dec) * Math.sin(p) * Math.cos(hour),
    Math.sin(dec) * Math.sin(p) + Math.cos(dec) * Math.cos(p) * Math.cos(hour),
  ];
}

const days = (when: Date) => when.getTime() / 86_400_000 - 10957.5;

/** Where the Sun stands, for a moment in universal time. Good to a hundredth of a degree in our own centuries. */
export function sun(when: Date, lon: number, lat: number): V3 {
  const d = days(when);
  const rad = Math.PI / 180;
  const g = (357.529 + 0.98560028 * d) * rad;
  const l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad;
  return overhead(d, l, 0, lon, lat);
}

/** Where the Moon stands, good to about a degree. */
export function moon(when: Date, lon: number, lat: number): V3 {
  const d = days(when);
  const rad = Math.PI / 180;
  const m = (134.963 + 13.064993 * d) * rad;
  const turn = (297.85 + 12.190749 * d) * rad;
  const l =
    (218.316 +
      13.176396 * d +
      6.289 * Math.sin(m) +
      1.274 * Math.sin(2 * turn - m) +
      0.658 * Math.sin(2 * turn)) *
    rad;
  return overhead(d, l, 5.128 * Math.sin((93.272 + 13.22935 * d) * rad) * rad, lon, lat);
}

/**
 * What throws the shadows: the Sun, or the Moon once the Sun is well down. The last number is how bright it is beside the
 * Sun. A full Moon is about 400,000 times fainter, and a half Moon ten times fainter than that.
 */
export function brightest(when: Date, lon: number, lat: number, up: V3, high: number): [...V3, number] {
  const s = sun(when, lon, lat);
  const low = dot(s, up);
  if (low > -0.07 || high > 60_000) return [...s, 1];
  const m = moon(when, lon, lat);
  const lit = (1 - dot(s, m)) / 2;
  const dusk = Math.min(1, Math.max(0, (-0.07 - low) / 0.09));
  return [...m, 2.5e-6 * lit ** 3.3 * dusk];
}
