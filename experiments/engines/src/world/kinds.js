// Every sort of thing that can stand in the world, in one list. A record names its sort by its number here.
// A model is a function of the detail (1 close by, 0.5 some way off, 0.1 far away) that gives plain arrays:
//   at  three numbers a point, in metres, y up, its front along +z
//   no  its normal
//   on  where the point lies on a wall (along, up, how long the wall is, how high), for brick and windows
//   of  -1 plain or -2 leaves, then its colour; or the sort of wall, how high a story is, and its own number
//   ix  three points to a face
import { THINGS } from '../ny/kit.js';
import { SORTS } from '../models.js';

const TREES = new Set(['tree', 'tree2', 'pine', 'cypress', 'olive', 'oak']), SHIPS = new Set(['sloop', 'ship', 'steamer', 'liner', 'freighter']);
/** A model of Rome carries colours and what it is made of. Here it only matters whether that is leaves. */
const roman = (make) => (g) => { const s = make(g), n = s.at.length / 3, of = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const c = [s.co[i * 4], s.co[i * 4 + 1], s.co[i * 4 + 2]], l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, dull = s.co[i * 4 + 3] === 2 ? 0.34 : 0.12; of.set([s.co[i * 4 + 3] === 5 ? -2 : -1, ...c.map((v) => (v + (l - v) * dull) * 0.9)], i * 4); } return { at: Float32Array.from(s.at), no: Float32Array.from(s.no), on: new Float32Array(n * 4), of, ix: Uint32Array.from(s.ix) }; };
export const models = [
  ...Object.entries(THINGS).map(([name, make]) => ({ name, make })),
  ...Object.entries(SORTS).flatMap(([name, list]) => list.map((make, i) => ({ name: `${name}${i + 1}`, make: roman(make) }))),
].map((m) => ({ ...m, tree: TREES.has(m.name.replace(/\d$/, '')) || TREES.has(m.name), ship: SHIPS.has(m.name) }));
/** What is left of a model from far away: a box with a flat roof, or for a tree a lump of leaves. */
export function plain({ at, no, on, of, ix }, { tree, ship }) {
  if (ship) return { at, no, on, of, ix };
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < at.length; i++) { lo[i % 3] = Math.min(lo[i % 3], at[i]); hi[i % 3] = Math.max(hi[i % 3], at[i]); }
  const A = [], N = [], O = [], F = [], I = [], point = (p, n, o, f) => { A.push(...p); N.push(...n); O.push(...o); F.push(...f); return A.length / 3 - 1; }, kinds = new Map(), top = [0, 0, 0, 0, 0], side = [0, 0, 0, 0];
  for (let i = 0; i < ix.length; i += 3) {
    const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]], v = (k, j) => at[k * 3 + j], e = [0, 1, 2].map((j) => v(b, j) - v(a, j)), d = [0, 1, 2].map((j) => v(c, j) - v(a, j)), size = Math.hypot(e[1] * d[2] - e[2] * d[1], e[2] * d[0] - e[0] * d[2], e[0] * d[1] - e[1] * d[0]) / 2, up = no[a * 3 + 1], f = [0, 1, 2, 3].map((j) => of[a * 4 + j]);
    if (up > 0.35) { top[0] += size; if (f[0] < 0) for (let j = 0; j < 3; j++) top[1 + j] += f[1 + j] * size; top[4] += ((v(a, 1) + v(b, 1) + v(c, 1)) / 3) * size; } else if (up > -0.35) { if (f[0] >= 0) { const k = f.join(' '); kinds.set(k, (kinds.get(k) ?? 0) + size); } else { side[0] += size; for (let j = 0; j < 3; j++) side[1 + j] += f[1 + j] * size; } }
  }
  const roof = top[0] ? [1, 2, 3].map((j) => top[j] / top[0]) : [0.2, 0.2, 0.2];
  if (tree) {
    const c = [0, 0, 0]; let n = 0; for (let i = 0; i < of.length; i += 4) if (of[i] < -1.5) { for (let j = 0; j < 3; j++) c[j] += of[i + 1 + j]; n++; } const leaf = n ? c.map((v) => v / n) : roof, m = lo.map((v, i) => (v + hi[i]) / 2), y0 = lo[1] + (hi[1] - lo[1]) * 0.12, P = [[m[0], hi[1], m[2]], ...[0, 1, 2, 3].map((k) => { const a = (k / 4) * Math.PI * 2 + 0.4; return [m[0] + (Math.cos(a) * (hi[0] - lo[0])) / 2, y0 + (hi[1] - y0) * 0.42, m[2] + (Math.sin(a) * (hi[2] - lo[2])) / 2]; }), [m[0], y0, m[2]]];
    const at2 = P.map((p, i) => { const d = [p[0] - m[0], i === 0 ? 4 : i === 5 ? -4 : 1.2, p[2] - m[2]], l = Math.hypot(...d); return point(p, d.map((v) => v / l), [0, 0, 0, 0], [-2, ...leaf.map((v) => v * (i === 0 ? 1.12 : i === 5 ? 0.6 : 0.92))]); }); for (let k = 0; k < 4; k++) { const a = at2[1 + k], b = at2[1 + ((k + 1) % 4)]; I.push(at2[0], b, a, at2[5], a, b); }
  } else {
    const best = [...kinds].sort((p, q) => q[1] - p[1])[0], wall = best && best[1] > side[0] ? best[0].split(' ').map(Number) : [-1, ...(side[0] ? [1, 2, 3].map((j) => side[j] / side[0]) : roof)], y1 = top[0] ? Math.max(lo[1] + 0.5, top[4] / top[0]) : hi[1], y0 = lo[1], [x0, , z0] = lo, [x1, , z1] = hi;
    for (const [[a, b], [c, d]] of [[[x0, z1], [x1, z1]], [[x1, z1], [x1, z0]], [[x1, z0], [x0, z0]], [[x0, z0], [x0, z1]]]) { const l = Math.hypot(c - a, d - b), n = [(b - d) / l, 0, (c - a) / l], f = A.length / 3; for (const [k, y] of [[0, y0], [1, y0], [1, y1], [0, y1]]) point([a + (c - a) * k, y, b + (d - b) * k], n, [k * l, y + 1.2, l, y1 + 1.2], wall); I.push(f, f + 1, f + 2, f, f + 2, f + 3); }
    const f = A.length / 3; for (const p of [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]) point(p, [0, 1, 0], [0, 0, 0, 0], [-1, ...roof]); I.push(f, f + 1, f + 2, f, f + 2, f + 3);
  }
  return { at: new Float32Array(A), no: new Float32Array(N), on: new Float32Array(O), of: new Float32Array(F), ix: new Uint32Array(I) };
}
export const number = (name) => models.findIndex((m) => m.name === name);
