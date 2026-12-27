// All models with their three grades of detail in one large set of arrays, for engines in which we pick the grade ourselves.
import { isTree, models, STEP } from './rome.js';
export const GRADES = [1, 0.5, 0.1];
export function merge(things, count) {
  const parts = models.map((f) => GRADES.map((g) => f(g))); let v = 0, n = 0;
  for (const p of parts) for (const m of p) { v += m.at.length / 3; n += m.ix.length; }
  const at = new Float32Array(v * 3), no = new Float32Array(v * 3), co = new Float32Array(v * 4), ix = new Uint32Array(n), spans = [];
  let a = 0, b = 0;
  parts.forEach((p, k) => { spans.push(p.map((m) => { at.set(m.at, a * 3); no.set(m.no, a * 3); co.set(m.co, a * 4); for (let i = 0; i < m.ix.length; i++) ix[b + i] = m.ix[i] + a; const s = [b, m.ix.length]; a += m.at.length / 3; b += m.ix.length; return s; })); });
  const many = new Uint32Array(models.length); for (let i = 0; i < count; i++) many[things[i * STEP + 7]]++;
  const ball = parts.map(([m]) => { let y0 = 1e9, y1 = -1e9, r = 0; for (let i = 0; i < m.at.length; i += 3) { y0 = Math.min(y0, m.at[i + 1]); y1 = Math.max(y1, m.at[i + 1]); } const y = (y0 + y1) / 2; for (let i = 0; i < m.at.length; i += 3) r = Math.max(r, Math.hypot(m.at[i], m.at[i + 1] - y, m.at[i + 2])); return [y, r]; });
  return { at, no, co, ix, spans, many, ball, trees: models.map((_, i) => isTree(i)) };
}
/** The culling on the graphics chip, in WGSL: for each thing, is it in view, and in which grade is it needed? */
export const CULL = (group, bind) => `
struct Of { planes: array<vec4f, 6>, eye: vec4f, light: vec4f, count: vec4u };
struct Model { ball: vec4f, first: vec4u };
@group(${group}) @binding(${bind[0]}) var<uniform> of_: Of;
@group(${group}) @binding(${bind[1]}) var<storage, read> things: array<vec4f>;
@group(${group}) @binding(${bind[2]}) var<storage, read> kinds: array<Model>;
@group(${group}) @binding(${bind[3]}) var<storage, read_write> seen: array<u32>;
@group(${group}) @binding(${bind[4]}) var<storage, read_write> draws: array<atomic<u32>>;
`;
export const CULL_BODY = `
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x + id.y * 4194240u; if (i >= of_.count.x) { return; }
  let a = things[i * 3u]; let b = things[i * 3u + 1u]; let k = u32(b.w); let m = kinds[k];
  let s = max(b.x, max(b.y, b.z)); let p = a.xyz + vec3f(0.0, m.ball.x * b.y, 0.0); let r = m.ball.y * s;
  let d = distance(p, of_.eye.xyz); let size = r * of_.eye.w / max(d, 0.1);
  if (size < 0.8) { return; }
  let g = select(select(2u, 1u, size > 26.0), 0u, size > 120.0);
  var inside = true; for (var q = 0u; q < 6u; q++) { if (dot(of_.planes[q], vec4f(p, 1.0)) < -r) { inside = false; } }
  if (inside) { let slot = of_.count.y + k * 3u + g; let n = atomicAdd(&draws[slot * 5u + 1u], 1u); seen[m.first.x + g * m.first.y + n] = i; }
  if (d < of_.light.w && size > 2.0) { let slot = of_.count.z + k * 3u + g; let n = atomicAdd(&draws[slot * 5u + 1u], 1u); seen[of_.count.w + m.first.x + g * m.first.y + n] = i; }
}`;
