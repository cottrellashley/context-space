// Reads a model file, puts it upright at its true size, says what it is made of, and makes simpler versions of it.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { STUFF } from './stuff.mjs';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder });
await MeshoptSimplifier.ready; MeshoptSimplifier.useExperimentalFeatures = true;
/**
 * The faces of a model file, in metres, y up, standing on 0 with its middle over the spot.
 *   high or wide   how high it is, or how wide at most, in metres. Without either, the file is taken to be in metres
 *   tilt           degrees by which it has to be set upright round [x, y, z] first, if the file has it lying down
 *   middle         where in the file the spot is, from 0 to 1 across its box. Usually [0.5, 0.5]
 *   stuff          what it is made of: one name, or a list from the ground up, [{ below: 47, is: 'granite' }, { is: 'copper' }]
 *   parts          names of parts of the file to leave out: { without: ['ground'] }
 */
export async function fromFile(path, f) {
  const doc = await io.read(path), at = [], co = [], ix = [], without = f.without ?? [];
  for (const s of doc.getRoot().listScenes()) s.traverse((n) => {
    const m = n.getMesh(); if (!m || without.some((w) => n.getName().includes(w))) return; const M = n.getWorldMatrix();
    for (const p of m.listPrimitives()) {
      if (p.getMode() !== 4 || without.includes(p.getMaterial()?.getName())) continue; const A = p.getAttribute('POSITION'), C = p.getAttribute('COLOR_0'), base = p.getMaterial()?.getBaseColorFactor() ?? [1, 1, 1, 1], first = at.length / 3, v = [0, 0, 0], c = [1, 1, 1, 1];
      for (let i = 0; i < A.getCount(); i++) { A.getElement(i, v); if (C) C.getElement(i, c); for (let k = 0; k < 3; k++) at.push(M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2] + M[12 + k]); co.push(base[0] * c[0], base[1] * c[1], base[2] * c[2]); }
      const I = p.getIndices(); if (I) for (let i = 0; i < I.getCount(); i++) ix.push(first + I.getScalar(i)); else for (let i = 0; i < A.getCount(); i++) ix.push(first + i);
    }
  });
  if (f.tilt) { const [a, b, c] = f.tilt.map((d) => (d * Math.PI) / 180), turn = (p, q, t) => { const [s, k] = [Math.sin(t), Math.cos(t)]; for (let i = 0; i < at.length; i += 3) { const [x, y] = [at[i + p], at[i + q]]; at[i + p] = x * k - y * s; at[i + q] = x * s + y * k; } }; if (a) turn(1, 2, a); if (b) turn(2, 0, b); if (c) turn(0, 1, c); }
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < at.length; i++) { lo[i % 3] = Math.min(lo[i % 3], at[i]); hi[i % 3] = Math.max(hi[i % 3], at[i]); }
  const k = f.high ? f.high / (hi[1] - lo[1]) : f.wide ? f.wide / Math.max(hi[0] - lo[0], hi[2] - lo[2]) : 1, [mx, mz] = f.middle ?? [0.5, 0.5], o = [lo[0] + (hi[0] - lo[0]) * mx, lo[1], lo[2] + (hi[2] - lo[2]) * mz];
  const P = new Float32Array(at.length); for (let i = 0; i < at.length; i++) P[i] = (at[i] - o[i % 3]) * k;
  return joined(P, new Uint32Array(ix), co, f);
}
/** Makes one point of all that lie on the same spot, and gives each face what it is made of. */
function joined(P, I, co, f) {
  const seen = new Map(), to = new Uint32Array(P.length / 3), at = []; let size = 0; for (const v of P) size = Math.max(size, Math.abs(v)); const step = Math.max(size * 2e-6, 1e-5);
  for (let i = 0; i < to.length; i++) { const q = `${Math.round(P[i * 3] / step)} ${Math.round(P[i * 3 + 1] / step)} ${Math.round(P[i * 3 + 2] / step)}`; let n = seen.get(q); if (n === undefined) { n = at.length / 3; seen.set(q, n); at.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } to[i] = n; }
  const ix = [], coloured = co.some((v) => v < 0.98), hue = coloured ? new Float32Array(at.length) : null; for (let i = 0; i < to.length; i++) if (hue) for (let k = 0; k < 3; k++) hue[to[i] * 3 + k] = co[i * 3 + k];
  for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [to[I[i]], to[I[i + 1]], to[I[i + 2]]]; if (a !== b && b !== c && a !== c) ix.push(a, b, c); }
  return { at: Float32Array.from(at), ix: Uint32Array.from(ix), hue, f, error: 0 };
}
const of = (mesh, y) => { const s = mesh.f.stuff; if (!s) return null; if (typeof s === 'string') return STUFF[s] ?? unknown(s); const hit = s.find((q) => q.below === undefined || y < q.below) ?? s.at(-1); return STUFF[hit.is] ?? unknown(hit.is); };
const unknown = (name) => { throw new Error(`nothing is known of the stuff “${name}”. There is: ${Object.keys(STUFF).join(', ')}`); };
/** The same with no more than `most` faces, and by how many metres it is wrong. `rough` for the coarsest, which may lose holes and thin parts. */
export function simpler(mesh, most, rough = false) {
  let { at, ix } = mesh, error = 0; const now = ix.length / 3;
  if (now > most) { const size = MeshoptSimplifier.getScale(at, 3), [out, e] = MeshoptSimplifier.simplify(ix, at, 3, most * 3, 1, rough ? ['Prune'] : ['Prune']); let got = out, err = e; if (out.length / 3 > most * 1.3) { const [o2, e2] = MeshoptSimplifier.simplifySloppy(ix, at, 3, null, most * 3, 1); if (o2.length) { got = o2; err = e2; } } ix = got; error = err * size; }
  return { at, ix, hue: mesh.hue, f: mesh.f, error: Math.max(error, mesh.error ?? 0), shape: dressed({ ...mesh, at, ix }) };
}
/** Normals, with an edge where two faces meet at more than `CREASE`, and what each face is made of. */
function dressed(mesh) {
  const { at, ix, hue, f } = mesh, CREASE = Math.cos(((f.crease ?? 38) * Math.PI) / 180), n = ix.length / 3, N = new Float32Array(n * 3), S = new Float32Array(n), round = Array(at.length / 3);
  for (let t = 0; t < n; t++) { const [a, b, c] = [ix[t * 3] * 3, ix[t * 3 + 1] * 3, ix[t * 3 + 2] * 3], u = [0, 1, 2].map((k) => at[b + k] - at[a + k]), v = [0, 1, 2].map((k) => at[c + k] - at[a + k]), w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...w) || 1e-9; for (let k = 0; k < 3; k++) N[t * 3 + k] = w[k] / l; S[t] = l; for (const p of [a, b, c]) (round[p / 3] ??= []).push(t); }
  const out = { at: [], no: [], on: null, of: [], ix: [], order: [] }, seen = new Map(); let high = 0; for (let i = 1; i < at.length; i += 3) high = Math.max(high, at[i]);
  for (let t = 0; t < n; t++) {
    const y = (at[ix[t * 3] * 3 + 1] + at[ix[t * 3 + 1] * 3 + 1] + at[ix[t * 3 + 2] * 3 + 1]) / 3, s = of(mesh, y); const c = s ? [s.kind, ...s.colour] : [-1, ...(hue ? [0, 1, 2].map((k) => (hue[ix[t * 3] * 3 + k] + hue[ix[t * 3 + 1] * 3 + k] + hue[ix[t * 3 + 2] * 3 + k]) / 3) : [0.45, 0.43, 0.4])];
    for (let k = 0; k < 3; k++) {
      const p = ix[t * 3 + k], m = [0, 0, 0]; for (const q of round[p]) if (N[q * 3] * N[t * 3] + N[q * 3 + 1] * N[t * 3 + 1] + N[q * 3 + 2] * N[t * 3 + 2] > CREASE) for (let j = 0; j < 3; j++) m[j] += N[q * 3 + j] * S[q]; const l = Math.hypot(...m) || 1, w = m.map((v) => Math.round((v / l) * 60)), key = `${p} ${w} ${c}`; let i = seen.get(key);
      if (i === undefined) { i = out.at.length / 3; seen.set(key, i); out.at.push(at[p * 3], at[p * 3 + 1], at[p * 3 + 2]); out.no.push(m[0] / l, m[1] / l, m[2] / l); out.of.push(...c); out.order.push(at[p * 3 + 1] / high); } out.ix.push(i);
    }
  }
  return out;
}
