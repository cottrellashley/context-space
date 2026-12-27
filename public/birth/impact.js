// Draws the great impact from the moments kept of its simulation. Any hour can be asked for, forwards or backwards.
import { camera, openChip } from './look.js';
const F16 = 'rgba16float', B = GPUBufferUsage, X = GPUTextureUsage;

export async function loadImpact(at = 'data/impact') {
  const man = await fetch(at + '.json').then((r) => r.json()), z = await fetch(at + '.bin').then((r) => r.body.pipeThrough(new DecompressionStream('deflate'))), raw = new Uint8Array(await new Response(z).arrayBuffer());
  const n = man.count, m = man.hours.length, first = raw.slice(0, n * 4), bits = new Uint32Array(n * m * 3), b = new Uint8Array(bits.buffer);
  for (let p = 0; p < 10; p++) for (let k = 0, o = n * 4 + p * n * m; k < m; k++) for (let i = 0; i < n; i++, o++) b[(k * n + i) * 12 + p] = raw[o];
  const w = new Int16Array(bits.buffer); for (let k = 1; k < m; k++) for (let i = 0; i < n; i++) { const c = (k * n + i) * 6, a = c - n * 6; w[c] += w[a]; w[c + 1] += w[a + 1]; w[c + 2] += w[a + 2]; b[c * 2 + 6] += b[a * 2 + 6]; b[c * 2 + 7] += b[a * 2 + 7]; }
  return { ...man, first, bits };
}
// The four moments round an hour and how much each counts, for a smooth path through all of them.
export function between(hours, t) {
  const n = hours.length; let k = 0, e = n - 2; while (k < e) { const c = (k + e + 1) >> 1; if (hours[c] <= t) k = c; else e = c - 1; }
  const a = hours[k], b = hours[k + 1], d = b - a, f = Math.max(0, Math.min(1, (t - a) / d)), f2 = f * f, f3 = f2 * f, w = [0, 2 * f3 - 3 * f2 + 1, 3 * f2 - 2 * f3, 0];
  const lean = (c, at) => { // the slope at a kept moment, from its two neighbours
    const l = at - 1 >= 0 ? hours[at] - hours[at - 1] : 0, r = at + 1 < n ? hours[at + 1] - hours[at] : 0, o = at - k; if (!l) { w[o + 1] -= c / r; w[o + 2] += c / r; } else if (!r) { w[o] -= c / l; w[o + 1] += c / l; } else { const p = r / (l + r) / l, q = l / (l + r) / r; w[o] -= c * p; w[o + 1] += c * (p - q); w[o + 2] += c * q; } };
  lean((f3 - 2 * f2 + f) * d, k); lean((f3 - f2) * d, k + 1); return { base: k - 1, w };
}

// The eye narrows as the rock begins to glow: how much light it lets in, by hours since the worlds touched.
const EYES = [[-0.02, 1], [0.12, 0.7], [0.6, 0.4], [1.5, 0.2], [3, 0.07], [6, 0.035]];
const eyes = (h) => { let i = EYES.findIndex(([a]) => h < a); if (i === 0) return EYES[0][1]; if (i < 0) return EYES.at(-1)[1]; const [a, x] = EYES[i - 1], [b, y] = EYES[i], f = (h - a) / (b - a); return x * (y / x) ** (f * f * (3 - 2 * f)); };

// Before the first kept moment the two worlds only fell towards each other. This follows that fall back in time, with no speed left
// over from far away, and gives where the smaller world was against the Earth, in radii of the Earth.
export function makeFall(data) {
  const w = new Int16Array(data.bits.buffer), size = Math.asinh(data.span), mean = (k) => { const s = [0, 0, 0]; let n = 0; for (let i = 0; i < data.count; i++) if (data.first[i * 4 + 3] === 1) { for (let c = 0; c < 3; c++) s[c] += Math.sinh(w[(k * data.count + i) * 6 + c] / 32767 * size); n++; } return s.map((x, c) => x / n - data.middle[k][c]); };
  const GM = 20.38, p = mean(0), q = mean(1), gap = data.hours[1] - data.hours[0], r0 = Math.hypot(...p); let x = [...p], v = q.map((a, c) => (p[c] - a) / gap); const fast = Math.hypot(...v), k = Math.sqrt(2 * GM / r0) / fast; v = v.map((a) => a * k);
  const rows = [[0, ...x]]; let t = 0; while (t < 9000) { const r = Math.hypot(...x), h = 0.02 * Math.sqrt(r ** 3 / GM), pull = (y) => { const d = Math.hypot(...y) ** 3; return y.map((a) => -GM * a / d); }; const a = pull(x); v = v.map((b, c) => b + a[c] * h / 2); x = x.map((b, c) => b + v[c] * h); const e = pull(x); v = v.map((b, c) => b + e[c] * h / 2); t += h; rows.push([t, ...x]); }
  return (back) => { if (back <= 0) return p; let lo = 0, hi = rows.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (rows[m][0] <= back) lo = m; else hi = m; } const f = Math.min(1, (back - rows[lo][0]) / (rows[hi][0] - rows[lo][0])); return [1, 2, 3].map((c) => rows[lo][c] + (rows[hi][c] - rows[lo][c]) * f); };
}

export async function makeImpact(canvas, opts = {}) {
  const dev = opts.dev ?? await openChip();
  const data = opts.data ?? await loadImpact(), src = {}; for (const n of ['agx', 'ink', 'world', 'splat', 'draw', 'rock', 'spray']) src[n] = opts.source?.[n] ?? await fetch(`wgsl/${n}.wgsl`).then((r) => r.text());
  const kids = Math.max(1, Math.round(76000 / data.count));      // about as many strokes, however finely the impact was worked out
  const errors = [], fall = makeFall(data); dev.addEventListener('uncapturederror', (e) => { errors.push(e.error.message); console.error(e.error.message); });
  const ctx = canvas.getContext('webgpu'), fmt = opts.grab ? 'rgba8unorm' : navigator.gpu.getPreferredCanvasFormat(); ctx.configure({ device: dev, format: fmt, alphaMode: 'opaque', usage: X.RENDER_ATTACHMENT | X.COPY_SRC });
  const mod = (...p) => dev.createShaderModule({ label: p.at(-1), code: p.map((x) => src[x]).join('\n') });
  const UB = new ArrayBuffer(1024), F = new Float32Array(UB), I = new Int32Array(UB), ub = dev.createBuffer({ size: 1024, usage: B.UNIFORM | B.COPY_DST });
  const store = (a) => { const b = dev.createBuffer({ size: a.byteLength, usage: B.STORAGE | B.COPY_DST }); dev.queue.writeBuffer(b, 0, a); return b; }, VF = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;
  const l0 = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: VF, buffer: {} }, { binding: 1, visibility: VF, sampler: {} }, ...[2, 3].map((binding) => ({ binding, visibility: VF, buffer: { type: 'read-only-storage' } }))] });
  const g0 = dev.createBindGroup({ layout: l0, entries: [{ binding: 0, resource: { buffer: ub } }, { binding: 1, resource: dev.createSampler({ magFilter: 'linear', minFilter: 'linear' }) }, { binding: 2, resource: { buffer: store(data.bits) } }, { binding: 3, resource: { buffer: store(data.first) } }] });
  const kinds = { t: { texture: {} }, z: { texture: { sampleType: 'depth' } } }, add = { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'one', dstFactor: 'one' } }, over = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };
  const pipe = (parts, entry, reads, targets, more = {}) => { const l = dev.createBindGroupLayout({ entries: [...reads].map((k, binding) => ({ binding, visibility: VF, ...kinds[k] })) }), module = mod(...parts); return { l, p: dev.createRenderPipeline({ label: entry, layout: dev.createPipelineLayout({ bindGroupLayouts: [l0, l] }), vertex: { module, entryPoint: 'vs' }, fragment: { module, entryPoint: entry, targets }, primitive: { topology: more.strip ? 'triangle-strip' : 'triangle-list' }, depthStencil: more.depth }) }; };
  const D = ['world', 'agx', 'ink', 'draw'], P = {
    deep: pipe(['world', 'splat'], 'deep', '', [], { strip: true, depth: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'greater' } }), lay: pipe(['world', 'splat'], 'lay', 'z', [0, 1, 2].map(() => ({ format: F16, blend: add })), { strip: true }),
    light: pipe(D, 'light', 'tttz', [{ format: F16 }]), down: pipe(D, 'down', 'tttz', [{ format: F16 }]), up: pipe(D, 'up', 'tttz', [{ format: F16 }]), tone: pipe(D, 'tone', 'tttz', [{ format: F16 }]),
    rock: pipe(['world', 'ink', 'rock'], 'fs', 'tttz', [{ format: fmt }]), spray: pipe(['world', 'spray'], 'fs', 'tttz', [{ format: fmt, blend: over }], { strip: true }),
  };
  const bind = (q, ...r) => dev.createBindGroup({ layout: q.l, entries: r.map((x, binding) => ({ binding, resource: x.createView() })) });
  let R, S, W = 0, H = 0;
  function resize(w, h, share = opts.share ?? 0.5) {
    W = canvas.width = w; H = canvas.height = h; const tex = (x, y, format = F16) => dev.createTexture({ size: [Math.max(1, x | 0), Math.max(1, y | 0)], format, usage: X.TEXTURE_BINDING | X.RENDER_ATTACHMENT | X.COPY_SRC }), vw = w * share, vh = h * share;
    R = { z: tex(vw, vh, 'depth32float'), a: [0, 1, 2].map(() => tex(vw, vh)), light: tex(vw, vh), tone: tex(vw, vh), dn: [], up: [] }; let x = vw, y = vh; for (let i = 0; i < 6; i++) { x /= 2; y /= 2; R.dn.push(tex(x, y)); R.up.push(tex(x, y)); }
    S = { deep: bind(P.deep), lay: bind(P.lay, R.z), light: bind(P.light, ...R.a, R.z), dn: R.dn.map((_, i) => { const s = i ? R.dn[i - 1] : R.light; return bind(P.down, s, s, s, R.z); }), up: R.dn.map((_, i) => (i === 5 ? null : bind(P.up, i === 4 ? R.dn[5] : R.up[i + 1], R.dn[i], R.dn[i], R.z))), tone: bind(P.tone, R.light, R.up[0], R.light, R.z), rock: bind(P.rock, R.a[0], R.a[1], R.tone, R.z), spray: bind(P.spray, R.a[0], R.a[1], R.tone, R.z) };
  }
  const middle = (t) => { const { base, w } = between(data.hours, t); return [0, 1, 2].map((c) => w.reduce((s, x, q) => s + (x ? x * data.middle[Math.max(0, Math.min(data.hours.length - 1, base + q))][c] : 0), 0)); };
  function frame(hour, view, seconds, knobs = {}) {
    const k = { exposure: 1, open: (view.pace ? Math.min(0.3, Math.abs(view.pace) * 0.06) : 0) + 0.04 + 0.08 * Math.max(0, Math.min(1, (hour - 2) / 5)), apart: 6, thin: 0.5, thick: 2.4, many: 0.8 * (12660 / data.count) ** (2 / 3), tones: 9, steps: 0.6, wash: 0.85, glow: 0.3, sun: 3.2, touch: data.touch ?? 1.12, ...knobs }; k.exposure *= eyes(hour - k.touch); const cam = camera(view, W / H), here = middle(hour); let o = 0; const put = (...v) => { for (const x of v) F[o++] = x; };
    put(...cam.vp, ...cam.r, cam.tx, ...cam.u, cam.ty, ...cam.f, 0, ...view.eye, 0, W, H, 1 / W, 1 / H, ...(view.sun ?? [-0.62, -0.70, 0.36]), k.sun, k.exposure, seconds, Math.exp(-Math.max(0, hour - k.touch) / 1.3), 1, k.apart, k.thin, k.thick, k.many, k.tones, k.steps, k.wash, k.glow, ...here, Math.max(0, Math.min(1, (hour - k.touch) / 3)), data.mass, Math.asinh(data.span), 0, 0);
    I[o++] = data.count; I[o++] = data.hours.length; o += 2; put(...(view.far ?? [0, 0, 0, 0])); for (let i = 0; i < 2; i++) put(...(view.quiet?.[i] ?? [0, 0, 0, 0]));
    const paths = Array.from({ length: 9 }, (_, j) => { const t = Math.max(data.hours[0], Math.min(data.hours.at(-1), hour + (j / 4 - 1) * k.open)); return { t, ...between(data.hours, t) }; });
    for (let j = 0; j < 12; j++) I[o++] = paths[Math.min(j, 8)].base; for (const p of paths) put(...p.w); for (const p of paths) { const m = middle(p.t); put(m[0] - here[0], m[1] - here[1], m[2] - here[2], 0); } { const back = data.hours[0] - hour, a = fall(back), b = fall(0); put(a[0] - b[0], a[1] - b[1], a[2] - b[2], 0); } dev.queue.writeBuffer(ub, 0, UB);
    const e = dev.createCommandEncoder(), pass = (views, z, ...draws) => { const p = e.beginRenderPass({ colorAttachments: views.map((v) => ({ view: v.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 0] })), ...(z ? { depthStencilAttachment: { view: z.createView(), depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 0 } } : {}) }); p.setBindGroup(0, g0); for (const [q, g, v = 3, n = 1] of draws) { p.setPipeline(q.p); p.setBindGroup(1, g); p.draw(v, n); } p.end(); };
    pass([], R.z, [P.deep, S.deep, 4, data.count]); pass(R.a, null, [P.lay, S.lay, 4, data.count]); pass([R.light], null, [P.light, S.light]); for (let i = 0; i < 6; i++) pass([R.dn[i]], null, [P.down, S.dn[i]]); for (let i = 4; i >= 0; i--) pass([R.up[i]], null, [P.up, S.up[i]]); pass([R.tone], null, [P.tone, S.tone]);
    const out = opts.grab ? (R.out ??= dev.createTexture({ size: [W, H], format: fmt, usage: X.RENDER_ATTACHMENT | X.COPY_SRC })) : ctx.getCurrentTexture(); pass([out], null, [P.rock, S.rock], [P.spray, S.spray, 18, data.count * kids]); dev.queue.submit([e.finish()]);
  }
  async function grab() { const bpr = Math.ceil(W * 4 / 256) * 256, b = dev.createBuffer({ size: bpr * H, usage: B.COPY_DST | B.MAP_READ }), e = dev.createCommandEncoder(); e.copyTextureToBuffer({ texture: R.out }, { buffer: b, bytesPerRow: bpr }, [W, H]); dev.queue.submit([e.finish()]); await b.mapAsync(GPUMapMode.READ); const a = new Uint8Array(b.getMappedRange()), o = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) o.set(a.subarray(y * bpr, y * bpr + W * 4), y * W * 4); return new ImageData(o, W, H); }
  return { dev, data, errors, fall, resize, frame, middle, grab };
}
