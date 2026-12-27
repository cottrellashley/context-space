// The pieces that a form can be put together from in a small program. Metres, y up; the spot is at [0, 0, 0], and the front looks along +z.
// Everything takes the name of what it is made of (see stuff.mjs). `from` and `to` say in which part of the building time a piece is
// made, from 0 to 1; without them it rises with its height.
import { STUFF } from './stuff.mjs';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export class Build {
  constructor(ground = () => 0) { this.ground = ground; this.free = []; this.at = []; this.no = []; this.on = []; this.of = []; this.ix = []; this.when = []; this.part = null; this.moves = []; }
  /** All that `run` makes is moved by [x, y, z] and then turned by so many degrees round an upright line. */
  put([x, y, z], turn, run) { const a = (turn * Math.PI) / 180; this.moves.push([x, y, z, Math.sin(a), Math.cos(a)]); run(); this.moves.pop(); return this; }
  /** All that `run` makes is built in this part of the building time: from its foot to its top, or as `along` says, which gives for a point [x, y, z] of the whole form how far on it is, from 0 to 1. */
  during(from, to, run, along = null) { const was = this.part; this.part = [from, to, along]; run(); this.part = was; return this; }
  /** Nothing else stands within `wide` metres of the line between two spots [x, z] while this does. */
  clear(a, b, wide) { this.free.push([...a, ...b, wide]); return this; }
  stuff(name) { if (Array.isArray(name)) return [-1, ...name]; const s = STUFF[name]; if (!s) throw new Error(`nothing is known of the stuff “${name}”. There is: ${Object.keys(STUFF).join(', ')}`); return [s.kind, ...s.colour]; }
  point(p, n, of, on = [0, 0, 0, 0]) { let [x, y, z] = p, [a, b, c] = n; for (let i = this.moves.length - 1; i >= 0; i--) { const [mx, my, mz, s, k] = this.moves[i]; [x, z] = [x * k + z * s + mx, z * k - x * s + mz]; y += my; [a, c] = [a * k + c * s, c * k - a * s]; } this.at.push(x, y, z); this.no.push(a, b, c); this.of.push(...of); this.on.push(...on); this.when.push(this.part); return this.at.length / 3 - 1; }
  /** A flat face with three corners or more, seen from the side on which they run against the clock. */
  face(pts, stuff) { const n = unit(cross(sub(pts[1], pts[0]), sub(pts[pts.length - 1], pts[0]))), of = this.stuff(stuff), f = this.at.length / 3; for (const p of pts) this.point(p, n, of); for (let i = 1; i + 1 < pts.length; i++) this.ix.push(f, f + i, f + i + 1); return this; }
  /** A box between two corners. `open` holds letters of the sides that nobody sees: l r (x), d u (y), b f (z). */
  box([x0, y0, z0], [x1, y1, z1], stuff, open = 'd') {
    if (!open.includes('f')) this.face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], stuff); if (!open.includes('b')) this.face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], stuff); if (!open.includes('r')) this.face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], stuff);
    if (!open.includes('l')) this.face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], stuff); if (!open.includes('u')) this.face([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], stuff); if (!open.includes('d')) this.face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], stuff); return this;
  }
  /** An upright body over any outline [[x, z], ...], given against the clock as seen from above. `top` narrows it towards its middle. */
  prism(outline, y0, y1, stuff, { top = 1, lid = stuff, middle = null } = {}) {
    let area = 0; for (let i = 0; i < outline.length; i++) { const a = outline[i], b = outline[(i + 1) % outline.length]; area += a[0] * b[1] - b[0] * a[1]; } const o = area > 0 ? [...outline].reverse() : outline, m = middle ?? [o.reduce((s, p) => s + p[0], 0) / o.length, o.reduce((s, p) => s + p[1], 0) / o.length], t = o.map(([x, z]) => [m[0] + (x - m[0]) * top, m[1] + (z - m[1]) * top]);
    for (let i = 0; i < o.length; i++) { const j = (i + 1) % o.length; this.face([[o[i][0], y0, o[i][1]], [o[j][0], y0, o[j][1]], [t[j][0], y1, t[j][1]], [t[i][0], y1, t[i][1]]], stuff); }
    if (lid && top > 1e-3) for (const [a, b, c] of cut(t)) this.face([a, b, c].map(([x, z]) => [x, y1, z]), lid); return this;
  }
  /** A round body from rings of [height, radius], or [height, radius, stuff]. `sides` is how many; `arc` how many degrees of the round, from `start`. */
  round(rings, sides, stuff, { x = 0, z = 0, arc = 360, start = 0, lid = true, wide = 1, sharp = false } = {}) {
    const w = sides + 1, F = this.at.length / 3, a0 = (start * Math.PI) / 180, da = (arc * Math.PI) / 180 / sides, P = (r, i) => [Math.cos(a0 + i * da) * r * wide, Math.sin(a0 + i * da) * r];
    if (sharp) { for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < sides; i++) { const [a, b, c, d] = [P(rings[k][1], i), P(rings[k][1], i + 1), P(rings[k + 1][1], i + 1), P(rings[k + 1][1], i)]; if (rings[k][1] > 1e-3) this.face([[x + b[0], rings[k][0], z + b[1]], [x + a[0], rings[k][0], z + a[1]], [x + d[0], rings[k + 1][0], z + d[1]], ...(rings[k + 1][1] > 1e-3 ? [[x + c[0], rings[k + 1][0], z + c[1]]] : [])], rings[k][2] ?? stuff); } }
    else {
      let n = 0; for (let k = 0; k + 1 < rings.length; k++) { const [y0, r0, s0] = rings[k], [y1, r1] = rings[k + 1], of = this.stuff(s0 ?? stuff), l = Math.hypot(y1 - y0, r1 - r0) || 1e-6, soft = (q, r) => { const p = rings[k + q], o = rings[k + r]; if (!p || !o) return null; const m = Math.hypot(o[0] - p[0], o[1] - p[1]) || 1e-6, d = ((y1 - y0) * (o[0] - p[0]) + (r1 - r0) * (o[1] - p[1])) / (l * m); return d > 0.7 ? [(o[0] - p[0]) / m, (o[1] - p[1]) / m] : null; }, own = [(y1 - y0) / l, (r1 - r0) / l], low = soft(-1, 0), high = soft(1, 2);
        for (const [y, r, e] of [[y0, r0, low], [y1, r1, high]]) { const d = e ? unit([own[0] + e[0], own[1] + e[1], 0]) : own; for (let i = 0; i <= sides; i++) { const c = Math.cos(a0 + i * da), s = Math.sin(a0 + i * da), [px, pz] = P(r, i); this.point([x + px, y, z + pz], unit([(c * d[0]) / wide, -d[1], s * d[0]]), of); } }
        const f = F + n; for (let i = 0; i < sides; i++) this.ix.push(f + i, f + w + i, f + i + 1, f + i + 1, f + w + i, f + w + i + 1); n += 2 * w; }
    }
    const [y, r, s] = rings.at(-1); if (lid && r > 1e-3) { const ring = []; for (let i = arc === 360 ? sides - 1 : sides; i >= 0; i--) { const p = P(r, i); ring.push([x + p[0], y, z + p[1]]); } if (arc !== 360) ring.push([x, y, z]); this.face(ring, s ?? stuff); } return this;
  }
  /** A bar or a cable along a line of points, with a thickness, and so many sides. */
  bar(line, thick, stuff, sides = 4) {
    const of = this.stuff(stuff), r = thick / 2; let up = [0.13, 0.31, 0.94];
    const rings = line.map((p, k) => { const d = unit(sub(line[Math.min(k + 1, line.length - 1)], line[Math.max(0, k - 1)])); if (Math.abs(d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) > 0.95) up = Math.abs(d[1]) < 0.7 ? [0, 1, 0] : [1, 0, 0]; const s = unit(cross(d, up)); up = cross(s, d); return [...Array(sides + 1)].map((_, i) => { const a = (i / sides) * Math.PI * 2 + Math.PI / 4, n = [0, 1, 2].map((j) => s[j] * Math.cos(a) + up[j] * Math.sin(a)); return this.point([p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r], n, of); }); });
    for (let k = 0; k + 1 < rings.length; k++) for (let i = 0; i < sides; i++) { const [a, b, c, d] = [rings[k][i], rings[k][i + 1], rings[k + 1][i], rings[k + 1][i + 1]]; this.ix.push(a, c, b, b, c, d); } return this;
  }
  /**
   * A wall with arches in it, standing between two spots [x, z], seen with the first on the left. Each opening is [from, to, foot, spring],
   * measured along the wall and up; over its spring it ends in a half circle, or in a point with `gothic`. `deep` is how thick the wall is.
   */
  arches([x0, z0], [x1, z1], y0, y1, holes, stuff, { deep = 1, steps = 8, back = null, gothic = false, both = false } = {}) {
    const L = Math.hypot(x1 - x0, z1 - z0), [ux, uz] = [(x1 - x0) / L, (z1 - z0) / L], [nx, nz] = [-uz, ux], P = (u, v, w = 0) => [x0 + ux * u - nx * w, v, z0 + uz * u - nz * w];
    const rise = ([a, b, , s], u) => { const r = (b - a) / 2, m = (a + b) / 2; if (!gothic) return s + Math.sqrt(Math.max(0, r * r - (u - m) ** 2)); const R = r * 1.55, c = u < m ? a + R : b - R; return s + Math.sqrt(Math.max(0, R * R - (u - c) ** 2)); };
    for (const side of both ? [0, 1] : [0]) {
      const w = side ? deep : 0, quad = (q) => this.face(side ? [...q].reverse() : q, stuff); let last = 0;
      for (const h of holes) { const [a, b, foot] = h; if (a > last) quad([P(last, y0, w), P(a, y0, w), P(a, y1, w), P(last, y1, w)]); if (foot > y0) quad([P(a, y0, w), P(b, y0, w), P(b, foot, w), P(a, foot, w)]); for (let i = 0; i < steps; i++) { const p = a + ((b - a) * i) / steps, q = a + ((b - a) * (i + 1)) / steps; quad([P(p, rise(h, p), w), P(q, rise(h, q), w), P(q, y1, w), P(p, y1, w)]); } last = b; }
      if (last < L) quad([P(last, y0, w), P(L, y0, w), P(L, y1, w), P(last, y1, w)]);
    }
    for (const h of holes) { const [a, b, foot, s] = h; this.face([P(a, foot), P(a, foot, deep), P(a, s, deep), P(a, s)], stuff); this.face([P(b, foot, deep), P(b, foot), P(b, s), P(b, s, deep)], stuff); for (let i = 0; i < steps; i++) { const p = a + ((b - a) * i) / steps, q = a + ((b - a) * (i + 1)) / steps; this.face([P(q, rise(h, q)), P(p, rise(h, p)), P(p, rise(h, p), deep), P(q, rise(h, q), deep)], stuff); if (back) this.face([P(p, foot, deep), P(q, foot, deep), P(q, rise(h, q), deep), P(p, rise(h, p), deep)], back); } }
    return this;
  }
  /** A roof with two slopes over a box, with its ridge along z, and its two ends closed. */
  gable([x0, z0], [x1, z1], y0, y1, stuff, end = stuff, over = 0) {
    const m = (x0 + x1) / 2, k = (y1 - y0) / (m - x0), e = y0 - over * k; this.face([[x1 + over, e, z1 + over], [x1 + over, e, z0 - over], [m, y1, z0 - over], [m, y1, z1 + over]], stuff); this.face([[x0 - over, e, z0 - over], [x0 - over, e, z1 + over], [m, y1, z1 + over], [m, y1, z0 - over]], stuff);
    this.face([[x0, y0, z1], [x1, y0, z1], [m, y1, z1]], end); this.face([[x1, y0, z0], [x0, y0, z0], [m, y1, z0]], end); return this;
  }
  /** A wall with windows, as the houses of the town have them. `kind`: 1 brick, 3 stone, 4 loft, 6 dark office, 7 glass, 8 tower; `story` is how high a story is. */
  windows([x0, z0], [x1, z1], y0, y1, kind, story, own = 0.3) { const d = [x1 - x0, z1 - z0], l = Math.hypot(...d), n = [-d[1] / l, 0, d[0] / l], f = this.at.length / 3; for (const [k, y] of [[0, y0], [1, y0], [1, y1], [0, y1]]) this.point([x0 + d[0] * k, y, z0 + d[1] * k], n, [kind, story, own, 0], [k * l, y + 1.2, l, y1 + 1.2]); this.ix.push(f, f + 1, f + 2, f, f + 2, f + 3); return this; }
  shape() {
    const { at, no, on, of, ix } = this; let high = 0; const lo = new Map(); for (let i = 0; i < this.when.length; i++) { const y = at[i * 3 + 1], w = this.when[i]; high = Math.max(high, y); const q = lo.get(w) ?? [1e9, -1e9]; q[0] = Math.min(q[0], y); q[1] = Math.max(q[1], y); lo.set(w, q); }
    const order = this.when.map((w, i) => { const y = at[i * 3 + 1]; if (!w) return Math.max(0.01, y / Math.max(high, 1e-6)); const [a, b] = lo.get(w), k = w[2] ? Math.max(0, Math.min(1, w[2]([at[i * 3], y, at[i * 3 + 2]]))) : b - a < 1e-6 ? 1 : (y - a) / (b - a); return w[0] + (w[1] - w[0]) * k; }); return { at, no, on, of, ix, order };
  }
}
/** Cuts a flat outline into triangles, corner by corner. */
export function cut(o) {
  const p = o.map((q) => q), out = [], area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); let guard = 0; const sign = Math.sign(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) || 1;
  while (p.length > 3 && guard++ < 5000) { let done = false; for (let i = 0; i < p.length; i++) { const a = p[(i + p.length - 1) % p.length], b = p[i], c = p[(i + 1) % p.length]; if (area(a, b, c) * sign <= 0) continue; if (p.some((q) => q !== a && q !== b && q !== c && area(a, b, q) * sign >= 0 && area(b, c, q) * sign >= 0 && area(c, a, q) * sign >= 0)) continue; out.push([a, b, c]); p.splice(i, 1); done = true; break; } if (!done) break; } if (p.length === 3) out.push(p); return out;
}
