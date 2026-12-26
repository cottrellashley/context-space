/**
 * The ground of the early Earth: a height in metres for any direction from its middle. It is a guess at a kind of
 * place and not a map, because no rock from this time is left.
 */
export type V3 = readonly [number, number, number];
export const R = 6.371e6;

// smooth noise that depends on nothing but the place
const PERM = (() => {
  const p = Uint8Array.from({ length: 256 }, (_, i) => i);
  let s = 20261;
  for (let i = 255; i > 0; i--) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const j = s % (i + 1);
    [p[i], p[j]] = [p[j]!, p[i]!];
  }
  return Uint8Array.from({ length: 512 }, (_, i) => p[i & 255]!);
})();
const slope = (h: number, x: number, y: number, z: number): number => {
  const k = h & 15;
  const u = k < 8 ? x : y;
  const v = k < 4 ? y : k === 12 || k === 14 ? x : z;
  return (k & 1 ? -u : u) + (k & 2 ? -v : v);
};
const s5 = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);
const lp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** About -1 to 1. */
export function noise(x: number, y: number, z: number): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  x -= i;
  y -= j;
  z -= k;
  const [X, Y, Z] = [i & 255, j & 255, k & 255];
  const [u, v, w] = [s5(x), s5(y), s5(z)];
  const a = PERM[X]! + Y;
  const b = PERM[X + 1]! + Y;
  const [aa, ab, ba, bb] = [
    PERM[a & 511]! + Z,
    PERM[(a + 1) & 511]! + Z,
    PERM[b & 511]! + Z,
    PERM[(b + 1) & 511]! + Z,
  ];
  const g = (h: number, dx: number, dy: number, dz: number): number => slope(PERM[h & 511]!, dx, dy, dz);
  return lp(
    lp(lp(g(aa, x, y, z), g(ba, x - 1, y, z), u), lp(g(ab, x, y - 1, z), g(bb, x - 1, y - 1, z), u), v),
    lp(
      lp(g(aa + 1, x, y, z - 1), g(ba + 1, x - 1, y, z - 1), u),
      lp(g(ab + 1, x, y - 1, z - 1), g(bb + 1, x - 1, y - 1, z - 1), u),
      v,
    ),
    w,
  );
}

const D = Math.PI / 180;
export const direction = (lat: number, lon: number): V3 => [
  Math.cos(lat * D) * Math.cos(lon * D),
  Math.sin(lat * D),
  -Math.cos(lat * D) * Math.sin(lon * D),
];
/** East, north and up at a direction from the middle. */
export function compass(n: V3): { east: V3; north: V3; up: V3 } {
  const l = Math.hypot(n[0], n[2]) || 1;
  const east: V3 = [n[2] / l, 0, -n[0] / l];
  const north: V3 = [
    n[1] * east[2] - n[2] * east[1],
    n[2] * east[0] - n[0] * east[2],
    n[0] * east[1] - n[1] * east[0],
  ];
  return { east, north, up: n };
}

/** Where the reader comes down, and which way they face there. */
export const SITE = { lat: -25, lon: 40, bearing: -45 };
const site = direction(SITE.lat, SITE.lon);
const at = compass(site);
const turn = SITE.bearing * D;
const mixed = (a: V3, b: V3, u: number, v: number): V3 => [
  a[0] * u + b[0] * v,
  a[1] * u + b[1] * v,
  a[2] * u + b[2] * v,
];
/** Forward from the site and to the right of it, along the ground. */
export const AHEAD = mixed(at.north, at.east, Math.cos(turn), Math.sin(turn));
export const RIGHT = mixed(at.north, at.east, -Math.sin(turn), Math.cos(turn));
export const UP = site;

/** The mountains that glow. Forward and to the right of the site in metres, how high, how wide, how wide the crater. */
export const VOLCANOES = [
  { f: 15500, r: 2500, high: 2700, wide: 9500, crater: 520 },
  { f: 27500, r: -11500, high: 3600, wide: 14000, crater: 800 },
  { f: 2150, r: -700, high: 135, wide: 430, crater: 26 },
] as const;

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** Lengths of the bumps in metres, each about half the one before. */
const BUMPS = Array.from({ length: 23 }, (_, i) => 1.9e6 / 2.03 ** i);

export interface Ground {
  /** Metres above the sea of lava. Below nothing it lies under it. */
  high: number;
  /** From 0 to 1, how much lava runs here. */
  hot: number;
}
const told: Ground = { high: 0, hot: 0 };
/**
 * `fine` is the distance between the points that are asked for. What is much smaller than that is left out, so a
 * place far away costs little and never flickers. The answer is written over by the next question.
 */
export function ground(n: V3, fine: number): Ground {
  const [x, y, z] = [n[0] * R, n[1] * R, n[2] * R];
  const has = (l: number): number => Math.max(0, Math.min(1, (l / fine - 2) / 2));
  let wide = 0;
  let amp = 1;
  for (let i = 0; i < 4; i++) {
    const l = BUMPS[i]!;
    wide += has(l) * amp * noise(x / l + 3.7, y / l - 1.2, z / l + 8.1);
    amp *= 0.58;
  }
  let high = wide * 2600 - 420;
  let rough = smooth(-300, 700, high);
  let hot = 0;

  // near the site the ground is laid out by hand, and only the small bumps are left to chance
  const d = Math.acos(Math.min(1, n[0] * UP[0] + n[1] * UP[1] + n[2] * UP[2])) * R;
  const near =
    d < 160000 ? 1 - smooth(42000, 90000, d * (1 + 0.8 * noise(x / 52000, y / 52000, z / 52000))) : 0;
  if (near > 0) {
    const f = (n[0] * AHEAD[0] + n[1] * AHEAD[1] + n[2] * AHEAD[2]) * R;
    const r = (n[0] * RIGHT[0] + n[1] * RIGHT[1] + n[2] * RIGHT[2]) * R;
    // a low shore under the feet, with an arm on each side, and then the open lava
    const bay =
      9 +
      85 * (1 - Math.exp(-((r / 150) ** 2))) +
      3 * Math.sin(r * 0.13 + 1) +
      1100 * smooth(120, 2600, Math.abs(r)) * noise(x / 2300, y / 2300 + 4, z / 2300) +
      has(30) * 7 * noise(x / 31, y / 31, z / 31);
    const inland = bay - f;
    let h =
      inland > 0
        ? 1.7 * (1 - Math.exp(-inland / 5)) + Math.min(inland, 6000) * 0.035 + 260 * smooth(400, 9000, inland)
        : inland * 0.12;
    h = Math.max(h, -60);
    // skerries
    const sk = has(260) * noise(x / 271 + 5, y / 271, z / 271 + 2);
    const off = smooth(60, 240, -inland) * (1 - smooth(5000, 9000, -inland));
    h = Math.max(h, off * (sk - 0.36) * 95 - 5);
    let rock = smooth(-2, 6, h);
    // a far shore
    const far = f - 15000 - 3000 * noise(x / 9000, y / 9000, z / 9000);
    if (far > 0) {
      const s = 320 * smooth(0, 7000, far) + 4;
      if (s > h) h = s;
      rock = Math.max(rock, smooth(0, 1500, far));
    }
    for (const v of VOLCANOES) {
      const [a, b] = [f - v.f, r - v.r];
      const q = Math.hypot(a, b);
      if (q > v.wide * 1.6) continue;
      const w = Math.atan2(b, a);
      const gully =
        1 +
        has(v.wide * 0.3) *
          0.13 *
          noise(Math.cos(w) * 5, Math.sin(w) * 5, q / v.wide + v.r) *
          smooth(0, v.wide * 0.4, q);
      const cone = v.high * 1.04 * Math.max(0, 1 - (q * gully) / (v.wide * 1.3)) ** 2.4 - 2;
      const rim = v.high * 0.8 * (1.02 - 0.24 * (1 - smooth(0, v.crater, q)));
      const top = q < v.crater ? Math.min(cone, rim) : cone;
      if (top > h) h = top;
      rock = Math.max(rock, smooth(v.wide * 1.6, v.wide * 0.8, q) * 0.5);
      hot = Math.max(hot, 1 - smooth(v.crater * 0.55, v.crater * 0.9, q));
      // lava runs down from the rim in a few streams
      for (let i = 0; i < 4; i++) {
        const way = Math.PI * (0.62 + 0.26 * i) + 0.55 * noise(q / (v.wide * 0.35), i * 7.3, v.f);
        let off2 = Math.abs(((w - way + 9 * Math.PI) % (2 * Math.PI)) - Math.PI);
        off2 *= q;
        const width = v.wide * (0.012 + 0.012 * (q / v.wide));
        hot = Math.max(
          hot,
          (1 - smooth(width * 0.5, width, off2)) * smooth(v.wide * (1.5 - 0.2 * i), v.wide * 0.6, q),
        );
      }
    }
    high = lp(high, h, near);
    rough = lp(rough, rock * smooth(1, 40, h) * 0.75, near);
    if (d < 600) rough *= smooth(40, 600, d) * 0.7 + 0.3;
  }

  // ridges, and then stones
  let ridge = 0;
  amp = 1;
  for (let i = 4; i < 12; i++) {
    const l = BUMPS[i]!;
    const k = has(l);
    if (k <= 0 || rough < 0.01) break;
    const v = 1 - Math.abs(noise(x / l + i, y / l, z / l - i)) * 1.8;
    ridge += k * amp * v;
    amp *= 0.5;
  }
  high += rough * ridge * lp(760, 170, near);
  const land = smooth(-1.5, 2.5, high);
  if (land > 0)
    for (let i = 11; i < BUMPS.length; i++) {
      const l = BUMPS[i]!;
      const k = has(l);
      if (k <= 0) break;
      const v = noise(x / l, y / l + i, z / l);
      // under the reader's feet only what is smaller than they are
      const calm = near > 0 && l > 6 ? smooth(l * 0.8, l * 6, d) : 1;
      const w = l < 60 ? 0.34 - Math.abs(v) : v * 0.8;
      high +=
        land * calm * k * w * l * (l < 5 ? 0.3 : l < 60 ? 0.17 : 0.1) * (0.35 + 0.65 * Math.max(rough, 0.3));
    }
  told.high = high;
  told.hot = hot * smooth(-3, 3, high);
  return told;
}
