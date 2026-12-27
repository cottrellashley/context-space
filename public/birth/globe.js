// The Moon while it was struck: craters laid down in the order of their ages. Any date can be opened at once, because the ground at a
// date is just the first so many craters on the list. Going forwards only the new ones are laid down; going back it starts again.
import { camera, openChip } from './look.js';
import { acrossAt, makePatch, opened, OPEN } from './minute.js';
const X = GPUTextureUsage, B = GPUBufferUsage;
const get = (u) => fetch(u).then((r) => { if (!r.ok) throw Object.assign(new Error(`${u} (${r.status})`), { kind: 'file' }); return r; });

export async function loadCraters(at = 'data/craters') {
  const man = await get(at + '.json').then((r) => r.json()), raw = new Uint8Array(await new Response((await get(at + '.bin')).body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), n = man.count, w = new Uint16Array(n * 7), b = new Uint8Array(w.buffer);
  for (let p = 0; p < 14; p++) for (let i = 0; i < n; i++) b[i * 14 + p] = raw[p * n + i];
  const list = new Uint32Array(n * 4), ages = [new Float32Array(n), new Float32Array(n)], wide = new Float32Array(n);
  for (let i = 0; i < n; i++) { const o = i * 7; list.set([w[o] | (w[o + 1] << 16), w[o + 2] | (w[o + 3] << 16), 0, w[o + 6]], i * 4); ages[0][i] = w[o + 4] / 65535 * 1.6 + 2.9; ages[1][i] = w[o + 5] / 65535 * 1.6 + 2.9; wide[i] = 10 * Math.exp(w[o + 3] / 65535 * Math.log(300)); }
  const bySize = Uint32Array.from(wide.keys()).sort((a, c) => wide[c] - wide[a]); return { ...man, list, ages, wide, bySize };
}
// How many craters there were at a date, in billions of years ago. view 0: fewer and fewer all the time. view 1: a late storm.
export function countAt(d, ago, view = 0) { const a = d.ages[view]; let lo = 0, hi = d.count; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] >= ago) lo = m + 1; else hi = m; } return lo; }

export function place(d, n) { const w = new Int16Array(d.list.buffer), o = n * 8; return [w[o] / 32767, w[o + 1] / 32767, w[o + 2] / 32767]; }

const SIDES = [[[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
export async function makeGlobe(canvas, opts = {}) {
  const dev = opts.dev ?? await openChip(), data = opts.data ?? await loadCraters(), src = {}; for (const n of ['ink', 'relief', 'rule', 'craters', 'globe', 'moon', 'rims', 'flashes', 'patch', 'ground', 'curtain']) src[n] = opts.source?.[n] ?? await get(`wgsl/${n}.wgsl`).then((r) => r.text());
  const errors = []; dev.addEventListener('uncapturederror', (e) => { errors.push(e.error.message); console.error(e.error.message); });
  const ctx = canvas.getContext('webgpu'), fmt = opts.grab ? 'rgba8unorm' : navigator.gpu.getPreferredCanvasFormat(); ctx.configure({ device: dev, format: fmt, alphaMode: 'opaque', usage: X.RENDER_ATTACHMENT | X.COPY_SRC });
  const mod = (...p) => dev.createShaderModule({ label: p.at(-1), code: p.map((x) => src[x]).join('\n') }), VF = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer = (a, usage) => { const b = dev.createBuffer({ size: a.byteLength, usage: usage | B.COPY_DST }); dev.queue.writeBuffer(b, 0, a); return b; };
  const list = buffer(data.list, B.STORAGE), bySize = buffer(data.bySize, B.STORAGE), F = new Float32Array(128), ub = buffer(F, B.UNIFORM), over = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };
  // the ground, on the six sides of a cube
  const N = opts.ground ?? 1536, cube = (format, n) => dev.createTexture({ size: [n, n, 6], format, usage: X.TEXTURE_BINDING | X.RENDER_ATTACHMENT }), ground = cube('rg16float', N), lasts = cube('r16uint', 1024);
  const lc = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: VF, buffer: {} }, { binding: 1, visibility: VF, buffer: { type: 'read-only-storage' } }] }), craters = mod('relief', 'craters');
  const layer = (entry, target) => dev.createRenderPipeline({ label: entry, layout: dev.createPipelineLayout({ bindGroupLayouts: [lc] }), vertex: { module: craters, entryPoint: 'vs' }, fragment: { module: craters, entryPoint: entry, targets: [target] }, primitive: { topology: 'triangle-strip' } });
  const most = { operation: 'max', srcFactor: 'one', dstFactor: 'one' }, lava = layer('lava', { format: 'rg16float', blend: { color: most, alpha: most }, writeMask: GPUColorWrite.GREEN }), lay = layer('lay', { format: 'rg16float', blend: over }), last = layer('last', { format: 'r16uint' }), sides = SIDES.map((s, i) => ({ g: dev.createBindGroup({ layout: lc, entries: [{ binding: 0, resource: { buffer: buffer(new Float32Array(s.flatMap((v) => [...v, 0])), B.UNIFORM) } }, { binding: 1, resource: { buffer: list } }] }), a: ground.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1 }), b: lasts.createView({ dimension: '2d', baseArrayLayer: i, arrayLayerCount: 1 }) }));
  let done = -1;
  function dig(e, many) {
    if (many === done) return; const again = many < done || done < 0, from = again ? 0 : done; done = many;
    const runs = []; let at = from; for (const [, n] of data.plains) if (n >= from && n < many) { if (n > at) runs.push([at, n - at]); runs.push([n, 0]); at = n + 1; } if (many > at) runs.push([at, many - at]);      // lava comes up in its turn among the craters
    for (const s of sides) for (const [view, pipe] of [[s.a, lay], [s.b, last]]) { const p = e.beginRenderPass({ colorAttachments: [{ view, loadOp: again ? 'clear' : 'load', storeOp: 'store', clearValue: [0, 0, 0, 0] }] }); p.setBindGroup(0, s.g); for (const [a, n] of runs) { if (!n && pipe === last) continue; p.setPipeline(n ? pipe : lava); p.draw(4, n || 1, 0, a); } p.end(); }
  }
  // the drawing
  const l0 = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: VF, buffer: {} }, { binding: 1, visibility: VF, sampler: {} }, { binding: 2, visibility: VF, texture: { viewDimension: 'cube' } }, { binding: 3, visibility: VF, buffer: { type: 'read-only-storage' } }, { binding: 4, visibility: VF, texture: { sampleType: 'uint', viewDimension: '2d-array' } }, { binding: 5, visibility: VF, texture: {} }, { binding: 6, visibility: VF, texture: {} }] }), l1 = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: VF, buffer: { type: 'read-only-storage' } }] });
  const lin = dev.createSampler({ magFilter: 'linear', minFilter: 'linear' }), all = ground.createView({ dimension: 'cube' }), patch = makePatch(dev, mod, all, lin);
  const g0 = dev.createBindGroup({ layout: l0, entries: [{ binding: 0, resource: { buffer: ub } }, { binding: 1, resource: lin }, { binding: 2, resource: all }, { binding: 3, resource: { buffer: list } }, { binding: 4, resource: lasts.createView({ dimension: '2d-array' }) }, { binding: 5, resource: patch.wider.createView() }, { binding: 6, resource: patch.closer.createView() }] }), g1 = dev.createBindGroup({ layout: l1, entries: [{ binding: 0, resource: { buffer: bySize } }] });
  const pipe = (parts, layouts, target, topology, depth) => { const module = mod(...parts); return dev.createRenderPipeline({ label: parts.at(-1), layout: dev.createPipelineLayout({ bindGroupLayouts: layouts }), vertex: { module, entryPoint: 'vs' }, fragment: { module, entryPoint: 'fs', targets: [target] }, primitive: { topology }, depthStencil: depth && { format: 'depth32float', depthCompare: 'greater-equal', depthWriteEnabled: depth === 'write' } }); };
  const moon = pipe(['relief', 'globe', 'ink', 'rule', 'moon'], [l0], { format: fmt }, 'triangle-list'), flash = pipe(['relief', 'globe', 'flashes'], [l0, l1], { format: fmt, blend: over }, 'triangle-strip'), blows = dev.createBuffer({ size: 64 * 32, usage: B.STORAGE | B.COPY_DST }), g2 = dev.createBindGroup({ layout: l1, entries: [{ binding: 0, resource: { buffer: blows } }] }), rims = pipe(['relief', 'globe', 'ink', 'rims'], [l0, l1], { format: fmt, blend: over }, 'triangle-strip');
  const land = pipe(['relief', 'globe', 'ink', 'rule', 'ground'], [l0], { format: fmt }, 'triangle-strip', 'write'), curtain = pipe(['relief', 'globe', 'ink', 'curtain'], [l0], { format: fmt, blend: over }, 'triangle-strip', 'read'); let deep = null, spotted = -1;
  let W = 0, H = 0, out = null; function resize(w, h) { W = canvas.width = w; H = canvas.height = h; out = null; deep?.destroy(); deep = null; }
  // view: { eye, target, up, fov } in radii of the Moon, from its middle. blow: { n, t, wide, close, stand, on } to watch crater n being made.
  function frame(ago, view, seconds, knobs = {}) {
    const k = { relief: 2.6, apart: 6, lines: 1, lift: 0.006, which: 0, ...knobs }, cam = camera(view, W / H), blow = view.blow, many = blow ? blow.n : countAt(data, ago, k.which); let o = 0; const put = (...v) => { for (const x of v) F[o++] = x; }, sun = view.sun, l = Math.hypot(...sun);
    put(...cam.r, cam.tx, ...cam.u, cam.ty, ...cam.f, 0, ...view.eye, 0, W, H, 1 / W, 1 / H, ...sun.map((x) => x / l), 1, ...(view.axis ?? [0, 0, 1]), k.lift, k.relief, seconds, k.apart, k.lines, ...(view.other ?? [0, 0, 0, 0]), ...(view.young ?? [0, 0, 0, 0]), ...(view.otherUp ?? [0, 0, 1]), 0, ...cam.vp, many, OPEN, 0.6, blow?.show ?? 0); for (let i = 0; i < 2; i++) put(...(view.quiet?.[i] ?? [0, 0, 0, 0])); if (blow) { const c = place(data, blow.n), [r, d] = opened(blow.t); put(...c, data.wide[blow.n], ...acrossAt(c), data.list[blow.n * 4 + 3] & 255, r, d, blow.t > 0 ? 1 : 0, blow.t, blow.wide, blow.close, blow.stand, blow.on ? 2 : 1); } else put(...Array(16).fill(0)); dev.queue.writeBuffer(ub, 0, F);
    let e = dev.createCommandEncoder(); dig(e, many); if (blow && spotted !== blow.n) { dev.queue.submit([e.finish()]); const c = place(data, blow.n); patch.make(c, acrossAt(c)); spotted = blow.n; e = dev.createCommandEncoder(); } if (opts.grab) out ??= dev.createTexture({ size: [W, H], format: fmt, usage: X.RENDER_ATTACHMENT | X.COPY_SRC });
    const px = H / 900, near = Math.max(Math.hypot(...view.eye) - 1, 0.02), least = 2.2 * cam.ty * near / 450 * 2 * 1737.4; let shown = 0, hi = data.count; while (shown < hi) { const m = (shown + hi) >> 1; if (data.wide[data.bySize[m]] >= least) shown = m + 1; else hi = m; }
    const at = (out ?? ctx.getCurrentTexture()).createView(), p = e.beginRenderPass({ colorAttachments: [{ view: at, loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] }); p.setBindGroup(0, g0); p.setPipeline(moon); p.draw(3); if (!blow?.on) { p.setPipeline(rims); p.setBindGroup(1, g1); p.draw(98, shown); }
    const f = view.flashes ?? []; if (f.length) { const a = new Float32Array(Math.min(64, f.length) * 8); f.slice(0, 64).forEach((q, i) => a.set([...place(data, q.n), data.wide[q.n], q.left, q.n % 1000], i * 8)); dev.queue.writeBuffer(blows, 0, a); p.setPipeline(flash); p.setBindGroup(1, g2); p.draw(4, a.length / 8); }
    p.end();
    if (blow?.on) {
      deep ??= dev.createTexture({ size: [W, H], format: 'depth32float', usage: X.RENDER_ATTACHMENT }); const p = e.beginRenderPass({ colorAttachments: [{ view: at, loadOp: 'load', storeOp: 'store' }], depthStencilAttachment: { view: deep.createView(), depthLoadOp: 'clear', depthStoreOp: 'discard', depthClearValue: 0 } });
      p.setBindGroup(0, g0); p.setPipeline(land); p.draw(2050, 520); if (blow.show > 0) { p.setPipeline(curtain); p.draw(18, 37001); } p.end();
    }
    dev.queue.submit([e.finish()]); api.many = many; api.shown = shown;
  }
  async function grab() { const bpr = Math.ceil(W * 4 / 256) * 256, b = dev.createBuffer({ size: bpr * H, usage: B.COPY_DST | B.MAP_READ }), e = dev.createCommandEncoder(); e.copyTextureToBuffer({ texture: out }, { buffer: b, bytesPerRow: bpr }, [W, H]); dev.queue.submit([e.finish()]); await b.mapAsync(GPUMapMode.READ); const a = new Uint8Array(b.getMappedRange()), c = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) c.set(a.subarray(y * bpr, y * bpr + W * 4), y * W * 4); return new ImageData(c, W, H); }
  const api = { dev, data, errors, resize, frame, grab }; return api;
}
