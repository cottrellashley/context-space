// A small builder of shapes, as plain arrays that any engine can take.
// Metres, y up, the front looks along +z. A point has a place, a normal, a colour (linear light) and what it is made of.
export const STUFF = { plaster: 0, brick: 1, tile: 2, stone: 3, wood: 4, leaf: 5, bark: 6, cloth: 7, skin: 8, earth: 9, dark: 10, water: 11 };
export const chance = (seed) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
export const hex = (h) => {
  const v = Number.parseInt(h.slice(1), 16);
  return [16, 8, 0].map((b) => { const c = ((v >> b) & 255) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
};
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const shade = (c, k) => c.map((v) => Math.min(1, v * k));

export class Shape {
  at = []; no = []; co = []; ix = [];
  get points() { return this.at.length / 3; }
  get faces() { return this.ix.length / 3; }
  point(p, n, c, stuff) { this.at.push(p[0], p[1], p[2]); this.no.push(n[0], n[1], n[2]); this.co.push(c[0], c[1], c[2], stuff); return this.points - 1; }
  /** A flat face with three corners or more, seen from the side on which they run against the clock. */
  face(pts, c, stuff) {
    const n = unit(cross(sub(pts[1], pts[0]), sub(pts[pts.length - 1], pts[0])));
    const first = this.points;
    for (const p of pts) this.point(p, n, c, stuff);
    for (let i = 1; i + 1 < pts.length; i++) this.ix.push(first, first + i, first + i + 1);
  }
  /** `skip` holds letters of the sides that nobody sees: l r (x), d u (y), b f (z). */
  box([x0, y0, z0], [x1, y1, z1], c, stuff, skip = '') {
    if (!skip.includes('f')) this.face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], c, stuff);
    if (!skip.includes('b')) this.face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], c, stuff);
    if (!skip.includes('r')) this.face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], c, stuff);
    if (!skip.includes('l')) this.face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], c, stuff);
    if (!skip.includes('u')) this.face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], c, stuff);
    if (!skip.includes('d')) this.face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], c, stuff);
  }
  /** Rings of points round an upright line: `rings` hold [height, radius], or a function of the angle for the radius. */
  lathe([x, z], rings, sides, c, stuff, { top = true, start = 0, flat = false } = {}) {
    const first = this.points;
    const r = (v, a) => (typeof v === 'function' ? v(a) : v);
    rings.forEach(([y, rad, col], k) => {
      for (let i = 0; i <= sides; i++) {
        const a = start + (i / sides) * Math.PI * 2;
        const R = r(rad, a);
        const lo = rings[Math.max(0, k - 1)], hi = rings[Math.min(rings.length - 1, k + 1)];
        const dy = hi[0] - lo[0] || 1e-3, dr = r(hi[1], a) - r(lo[1], a);
        const e = 0.05, da = (r(rad, a + e) - r(rad, a - e)) / (2 * e);
        const out = [Math.cos(a), Math.sin(a)], side = [-Math.sin(a), Math.cos(a)];
        const nx = out[0] - (side[0] * da) / Math.max(R, 1e-3), nz = out[1] - (side[1] * da) / Math.max(R, 1e-3);
        this.point([x + out[0] * R, y, z + out[1] * R], unit([nx, -dr / dy, nz]), col ?? c, stuff);
      }
    });
    const w = sides + 1;
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < sides; i++) {
      const a = first + k * w + i, b = a + 1, d = a + w, e = d + 1;
      this.ix.push(a, d, b, b, d, e);
    }
    if (top) {
      const [y, rad, col] = rings[rings.length - 1];
      const ring = [];
      for (let i = sides - 1; i >= 0; i--) { const a = start + (i / sides) * Math.PI * 2, R = r(rad, a); ring.push([x + Math.cos(a) * R, y, z + Math.sin(a) * R]); }
      if (r(rad, 0) > 1e-3) this.face(ring, col ?? c, stuff);
    }
  }
  /** A tube along a line of points with a thickness each. */
  tube(line, sides, c, stuff) {
    const first = this.points;
    let up = [0.31, 0.2, 0.93];
    line.forEach(([p, rad], k) => {
      const d = unit(sub(line[Math.min(k + 1, line.length - 1)][0], line[Math.max(0, k - 1)][0]));
      const s = unit(cross(d, up)); up = cross(s, d);
      for (let i = 0; i <= sides; i++) {
        const a = (i / sides) * Math.PI * 2, n = [0, 1, 2].map((j) => s[j] * Math.cos(a) + up[j] * Math.sin(a));
        this.point([p[0] + n[0] * rad, p[1] + n[1] * rad, p[2] + n[2] * rad], n, c, stuff);
      }
    });
    const w = sides + 1;
    for (let k = 0; k + 1 < line.length; k++) for (let i = 0; i < sides; i++) {
      const a = first + k * w + i, b = a + 1, d = a + w, e = d + 1;
      this.ix.push(a, d, b, b, d, e);
    }
  }
  arrays() {
    return { at: new Float32Array(this.at), no: new Float32Array(this.no), co: new Float32Array(this.co), ix: new Uint32Array(this.ix) };
  }
}

/** A wall with openings that have real depth. `cells` hold [u0, u1, v0, v1] of each opening and what fills it. */
export function wall(S, { at, along, wide, high, holes, colour, stuff, deep = 0.35, detail, base }) {
  // along: a unit vector in the plane of the ground; the wall looks to the side `out`.
  const out = [-along[2], 0, along[0]];
  const P = (u, v, w = 0) => [at[0] + along[0] * u + out[0] * w, at[1] + v, at[2] + along[2] * u + out[2] * w];
  const quad = (u0, u1, v0, v1, w, c, s) => S.face([P(u0, v0, w), P(u1, v0, w), P(u1, v1, w), P(u0, v1, w)], c, s);
  if (detail < 1 || !holes.length) {
    quad(0, wide, 0, high, 0, colour, stuff);
    if (detail > 0.2) for (const h of holes) quad(h.u0, h.u1, h.v0, h.v1, 0.04, h.colour, h.stuff);
    return { P, out };
  }
  // cut the wall into upright strips, and each strip round its holes
  const cuts = [...new Set([0, wide, ...holes.flatMap((h) => [h.u0, h.u1])])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [u0, u1] = [cuts[i], cuts[i + 1]], m = (u0 + u1) / 2;
    let v = 0;
    for (const h of holes.filter((o) => o.u0 < m && o.u1 > m).sort((a, b) => a.v0 - b.v0)) { if (h.v0 > v + 1e-3) quad(u0, u1, v, h.v0, 0, colour, stuff); v = h.v1; }
    if (v < high - 1e-3) quad(u0, u1, v, high, 0, colour, stuff);
  }
  for (const { u0, u1, v0, v1, colour: c, stuff: s, frame } of holes) {
    const f = frame ?? colour, fs = frame ? STUFF.stone : stuff;
    S.face([P(u0, v0), P(u0, v0, -deep), P(u0, v1, -deep), P(u0, v1)], shade(f, 0.92), fs);
    S.face([P(u1, v0, -deep), P(u1, v0), P(u1, v1), P(u1, v1, -deep)], shade(f, 0.92), fs);
    S.face([P(u0, v0, -deep), P(u0, v0), P(u1, v0), P(u1, v0, -deep)], f, fs);
    S.face([P(u0, v1), P(u0, v1, -deep), P(u1, v1, -deep), P(u1, v1)], shade(f, 0.7), fs);
    quad(u0, u1, v0, v1, -deep, c, s);
  }
  return { P, out };
}

/** One slope of a tiled roof: the eave from a to b (seen from outside, against the clock), the ridge from d to c. */
export function slope(S, a, b, c, d, colour, detail, step = 0.55) {
  S.face([a, b, c, d], colour, STUFF.tile);
  if (detail < 1) return;
  const long = Math.hypot(...sub(b, a)), n = Math.max(2, Math.round(long / step));
  const nor = unit(cross(sub(b, a), sub(d, a)));
  const along = unit(sub(b, a));
  // where each row of cover tiles ends at the top: on the ridge, or on the hip to its left or right
  const D = sub(d, a), C = sub(c, a), dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const fall = unit(sub(D, along.map((v) => v * dot(D, along))));
  const [ud, vd, uc, vc] = [dot(D, along), dot(D, fall), dot(C, along), dot(C, fall)];
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n) * long;
    let v = u < ud ? (vd * u) / Math.max(ud, 1e-6) : u > uc ? (vc * (long - u)) / Math.max(long - uc, 1e-6) : vd + ((vc - vd) * (u - ud)) / Math.max(uc - ud, 1e-6);
    v -= 0.05;
    if (v < 0.3) continue;
    const r = Math.min(0.13, step * 0.26), tone = shade(colour, 0.86 + 0.3 * ((i * 0.618) % 1));
    const Q = (du, h, w) => [0, 1, 2].map((k) => a[k] + along[k] * (u + du) + fall[k] * w + nor[k] * h);
    const [w0, w1] = [-0.06, v];
    S.face([Q(-r, 0.01, w0), Q(-r * 0.45, r * 0.85, w0), Q(-r * 0.45, r * 0.85, w1), Q(-r, 0.01, w1)].reverse(), tone, STUFF.tile);
    S.face([Q(-r * 0.45, r * 0.85, w0), Q(r * 0.45, r * 0.85, w0), Q(r * 0.45, r * 0.85, w1), Q(-r * 0.45, r * 0.85, w1)], tone, STUFF.tile);
    S.face([Q(r * 0.45, r * 0.85, w0), Q(r, 0.01, w0), Q(r, 0.01, w1), Q(r * 0.45, r * 0.85, w1)], tone, STUFF.tile);
    S.face([Q(-r, 0.01, w0), Q(r, 0.01, w0), Q(r * 0.45, r * 0.85, w0), Q(-r * 0.45, r * 0.85, w0)], shade(tone, 0.8), STUFF.tile);
  }
}
