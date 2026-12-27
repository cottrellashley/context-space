// One small blow on the Moon, watched from close by, second by second. Everything in it follows straight from the time since the blow,
// so any second can be opened at once, and it runs backwards as well as forwards. The stone is a kilometre wide and falls at 17 km/s.
import { place } from './globe.js';
const B = GPUBufferUsage, X = GPUTextureUsage, WIDER = 200, CLOSER = 36, N = 2048;
export const OPEN = 56;                                                            // seconds until the hole stops growing, after Schmidt and Housen 1987
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), smooth = (a, b, x) => { const f = clamp((x - a) / (b - a), 0, 1); return f * f * (3 - 2 * f); };

// Which crater on the list to watch: one about twenty kilometres wide, of about the right age, with the Sun low, and in view.
export function choose(d, ago, sun, eye) {
  let best = -1, least = 1e9; for (let n = 0; n < d.count; n++) { const D = d.wide[n], a = d.ages[0][n]; if (D < 19.5 || D > 23 || Math.abs(a - ago) > 0.05 || ((d.list[n * 4 + 3] >> 8) & 3)) continue; const c = place(d, n), low = dot(c, sun), seen = dot(c, eye); if (seen < 0.45) continue; const off = Math.abs(low - 0.25) * 4 + Math.abs(a - ago) * 3 - seen; if (off < least) { least = off; best = n; } }
  return best;
}
// The hole t seconds after the blow: how far it has opened and how deep it is, as parts of what it ends as.
export function opened(t) { if (t <= 0) return [0, 0]; const s = clamp(t / OPEN, 0, 1), k = Math.sin(s * Math.PI / 2) ** 0.36; return [k, Math.min(1, k * (1 + 0.12 * Math.sin(Math.PI * smooth(0.05, 1.6, t / OPEN))))]; }

// The finer ground round it. Small craters are placed by chance, as many as the slope of the counts asks for.
export function makePatch(dev, mod, round, lin) {
  const tex = (n) => dev.createTexture({ size: [n, n], format: 'rg16float', usage: X.TEXTURE_BINDING | X.RENDER_ATTACHMENT }), wider = tex(N), closer = tex(N), blank = tex(1), VF = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;
  const l = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: VF, buffer: {} }, { binding: 1, visibility: VF, buffer: { type: 'read-only-storage' } }, { binding: 2, visibility: VF, sampler: {} }, { binding: 3, visibility: VF, texture: { viewDimension: 'cube' } }, { binding: 4, visibility: VF, texture: {} }] }), m = mod('relief', 'patch'), over = { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' };
  const pipe = (vs, fs, topology, blend) => dev.createRenderPipeline({ label: 'patch ' + fs, layout: dev.createPipelineLayout({ bindGroupLayouts: [l] }), vertex: { module: m, entryPoint: vs }, fragment: { module: m, entryPoint: fs, targets: [{ format: 'rg16float', blend }] }, primitive: { topology } }), base = pipe('vsBase', 'base', 'triangle-list'), lay = pipe('vs', 'lay', 'triangle-strip', { color: over, alpha: over });
  const buf = (a, usage) => { const b = dev.createBuffer({ size: a.byteLength, usage: usage | B.COPY_DST }); dev.queue.writeBuffer(b, 0, a); return b; };
  function lots(half, from, to, seed, thin) {
    let s = seed; const r = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const n = Math.round(4.2e-4 * (20 / from) ** 2.2 * (2 * half) ** 2 * thin), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { const D = Math.min(to, from * r() ** (-1 / 2.2)); a.set([(r() * 2 - 1) * half, (r() * 2 - 1) * half, D, Math.floor(r() * 250) + 0.12 + 0.86 * r() ** 1.6], i * 4); } return a;
  }
  function make(spot, across) {
    const e = dev.createCommandEncoder(); for (const [t, half, from, to, under, seed, thin] of [[wider, WIDER, 2.4, 20, blank, 11, 0.35], [closer, CLOSER, 0.5, 2.4, wider, 23, 0.10]]) {
      const items = lots(half, from, to, seed, thin), g = dev.createBindGroup({ layout: l, entries: [{ binding: 0, resource: { buffer: buf(new Float32Array([...spot, 0, ...across, 0, half, under === blank ? 1 : 0, WIDER, 0]), B.UNIFORM) } }, { binding: 1, resource: { buffer: buf(items, B.STORAGE) } }, { binding: 2, resource: lin }, { binding: 3, resource: round }, { binding: 4, resource: under.createView() }] });
      const p = e.beginRenderPass({ colorAttachments: [{ view: t.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] }] }); p.setBindGroup(0, g); p.setPipeline(base); p.draw(3); p.setPipeline(lay); p.draw(4, items.length / 4); p.end();
    } dev.queue.submit([e.finish()]);
  }
  return { wider, closer, make };
}
export function acrossAt(c) { const t = unit(cross(Math.abs(c[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1], c)); return t; }
