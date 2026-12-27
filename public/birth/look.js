// Draws the disc from its state. A bench for judging the look until the engine carries it: WebGPU and WGSL, no libraries.
import { state } from './state.js';
import { tilesFor, clocksFor, MOST_TILES, LEVELS } from './strokes.js';

const F16 = 'rgba16float';
const fault = (kind, detail = '') => Object.assign(new Error(detail || kind), { kind });
const get = (u) => fetch(u).then((r) => { if (!r.ok) throw fault('file', `${u} (${r.status})`); return r; }, (e) => { throw fault('file', `${u} (${e.message})`); });
const text = (u) => get(u).then((r) => r.text());

// Asks the browser for the graphics chip. What can go wrong is told apart here, so that the page can say what to do about it.
export async function openChip() {
  if (!navigator.gpu) throw fault(isSecureContext ? 'browser' : 'address');
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }) ?? await navigator.gpu.requestAdapter();
  if (!adapter) throw fault('chip');
  return await adapter.requestDevice({ requiredFeatures: ['timestamp-query'].filter((f) => adapter.features.has(f)) }).catch((e) => { throw fault('refused', e.message); });
}

export async function makeLook(canvas, opts = {}) {
  const dev = opts.dev ?? await openChip();
  const errors = []; dev.addEventListener('uncapturederror', (e) => { errors.push(e.error.message); console.error(e.error.message); if (errors.length === 1) opts.trouble?.(fault('picture', e.error.message)); });
  dev.lost.then((l) => { if (l.reason !== 'destroyed') opts.trouble?.(fault('lost', l.message)); });
  const ctx = canvas.getContext('webgpu'); const fmt = opts.grab ? 'rgba8unorm' : navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device: dev, format: fmt, alphaMode: 'opaque', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });

  const src = {}; for (const n of ['common', 'full', 'eddies', 'noise', 'nebula', 'map', 'volume', 'light', 'march', 'veil', 'sky', 'stars', 'agx', 'post', 'skin', 'smooth', 'strokes', 'pick', 'lines', 'ink', 'page', 'worlds']) src[n] = opts.source?.[n] ?? await text(`wgsl/${n}.wgsl`);
  const mod = (label, ...parts) => dev.createShaderModule({ label, code: parts.map((p) => src[p]).join('\n') });

  // ---- what every pass can read ----
  const UB = new ArrayBuffer(2048), U = new Float32Array(UB);
  const ubuf = dev.createBuffer({ size: 2048, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const vis = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT | GPUShaderStage.COMPUTE;
  const g0l = dev.createBindGroupLayout({ entries: [{ binding: 0, visibility: vis, buffer: {} }, ...[1, 2, 3, 4].map((binding) => ({ binding, visibility: vis, sampler: {} }))] });
  const samp = (u, v = u, w = u) => dev.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', addressModeU: u, addressModeV: v, addressModeW: w });
  const g0 = dev.createBindGroup({ layout: g0l, entries: [{ binding: 0, resource: { buffer: ubuf } }, { binding: 1, resource: samp('clamp-to-edge') }, { binding: 2, resource: samp('repeat') }, { binding: 3, resource: samp('repeat', 'clamp-to-edge') }, { binding: 4, resource: samp('clamp-to-edge', 'repeat', 'clamp-to-edge') }] });
  const T = { t2: { texture: {} }, a2: { texture: { viewDimension: '2d-array' } }, t3: { texture: { viewDimension: '3d' } }, cube: { texture: { viewDimension: 'cube' } }, s2: { storageTexture: { format: F16 } }, s3: { storageTexture: { format: F16, viewDimension: '3d' } }, n8: { storageTexture: { format: 'rgba8snorm', viewDimension: '3d' } }, sa: { storageTexture: { format: F16, viewDimension: '2d-array' } }, u: { buffer: { hasDynamicOffset: true } }, buf: { buffer: { type: 'read-only-storage' } }, out: { buffer: { type: 'storage' } } };
  const lay = (visibility, ...k) => dev.createBindGroupLayout({ entries: k.map((x, binding) => ({ binding, visibility, ...T[x] })) });
  const C = GPUShaderStage.COMPUTE, Fr = GPUShaderStage.FRAGMENT, Ve = GPUShaderStage.VERTEX;
  const compute = (name, k, parts) => { const l = lay(C, ...k); return { l, p: dev.createComputePipeline({ label: name, layout: dev.createPipelineLayout({ bindGroupLayouts: [g0l, l] }), compute: { module: mod(name, ...parts) } }) }; };
  const draw = (name, k, parts, entry, targets, extra = {}) => { const l = lay(extra.vis ?? Fr, ...k), module = mod(name, ...parts); return { l, p: dev.createRenderPipeline({ label: name, layout: dev.createPipelineLayout({ bindGroupLayouts: [g0l, l] }), vertex: { module, entryPoint: extra.from ?? 'vs' }, fragment: { module, entryPoint: entry, targets }, primitive: { topology: extra.top ?? 'triangle-list' } }) }; };
  const bind = (pipe, ...r) => dev.createBindGroup({ layout: pipe.l, entries: r.map((x, binding) => ({ binding, resource: x.createView ? x.createView(x.asCube ? { dimension: 'cube' } : x.asArray ? { dimension: '2d-array' } : {}) : x })) });

  const over = { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' } };
  const P = {
    noise: compute('noise', ['n8'], ['common', 'noise']),
    map: compute('map', ['a2', 't3', 's2', 'buf'], ['common', 'map']),
    veil: compute('veil', ['t3', 'out'], ['common', 'veil']),
    volume: compute('volume', ['t2', 't3', 's3'], ['common', 'eddies', 'volume']),
    light: compute('light', ['t3', 's3'], ['common', 'light']),
    nebula: compute('nebula', ['t3', 'u', 'sa'], ['common', 'nebula']),
    march: draw('march', ['t3', 't3', 't3', 't2'], ['common', 'full', 'eddies', 'march'], 'fs', [{ format: F16 }, { format: F16 }]),
    sky: draw('sky', ['cube'], ['common', 'full', 'sky'], 'fs', [{ format: F16 }]),
    stars: draw('stars', ['buf'], ['common', 'stars'], 'fs', [{ format: F16, blend: { color: { srcFactor: 'one', dstFactor: 'one' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } }], { vis: Ve, top: 'triangle-strip' }),
    gather: draw('gather', ['t2', 't2', 't2', 't2'], ['common', 'full', 'eddies', 'agx', 'post'], 'gather', [{ format: F16 }, { format: F16 }]),
    join: draw('join', ['t2', 't2', 't2', 't2', 'buf', 't3'], ['common', 'full', 'eddies', 'agx', 'post'], 'join', [{ format: F16 }]),
    down: draw('down', ['t2', 't2', 't2', 't2'], ['common', 'full', 'eddies', 'agx', 'post'], 'down', [{ format: F16 }]),
    up: draw('up', ['t2', 't2', 't2', 't2'], ['common', 'full', 'eddies', 'agx', 'post'], 'up', [{ format: F16 }]),
    skin: compute('skin', ['t3', 's2'], ['common', 'skin']),
    smooth: compute('smooth', ['t2', 's2'], ['common', 'smooth']),
    pick: compute('pick', ['buf', 'buf', 't2', 't2', 't2', 'out', 'out'], ['common', 'strokes', 'pick']),
    tone: draw('tone', ['t2', 't2', 't2', 'buf'], ['common', 'full', 'agx', 'ink', 'page'], 'tone', [{ format: F16 }]),
    lay: draw('lay', ['t2', 't2', 't2', 'buf'], ['common', 'full', 'agx', 'ink', 'page'], 'lay', [{ format: fmt }]),
    lines: draw('lines', ['buf', 't2', 't2', 't2'], ['common', 'strokes', 'lines'], 'fs', [{ format: fmt, blend: over }], { vis: Ve | Fr, top: 'triangle-strip' }),
    paths: draw('paths', ['buf'], ['common', 'worlds'], 'pen', [{ format: fmt, blend: over }], { vis: Ve | Fr, top: 'triangle-strip', from: 'line' }),
    marks: draw('marks', ['buf'], ['common', 'worlds'], 'mark', [{ format: fmt, blend: over }], { vis: Ve | Fr, top: 'triangle-strip', from: 'dot_' }),
    show: draw('show', ['t2', 't2', 't2', 't2'], ['common', 'full', 'eddies', 'agx', 'post'], 'show', [{ format: fmt }]),
  };

  // ---- how long each pass takes on the chip ----
  const timed = opts.time && dev.features.has('timestamp-query'); const TQ = timed ? dev.createQuerySet({ type: 'timestamp', count: 64 }) : null;
  const tq = timed ? { r: dev.createBuffer({ size: 512, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC }), m: dev.createBuffer({ size: 512, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }), names: [], busy: false, ms: {} } : null;
  const stamp = (name) => { if (!timed || tq.busy) return {}; const i = tq.names.length * 2; tq.names.push(name); return { timestampWrites: { querySet: TQ, beginningOfPassWriteIndex: i, endOfPassWriteIndex: i + 1 } }; };

  // ---- things made once ----
  const G = { nr: 384, np: 640, nz: 40, na: 48, noise: 128, mapP: 2048, mapR: 1024, sky: 1024, ...opts.grid };
  const tex = (size, format, usage, more = {}) => dev.createTexture({ size, format, usage, ...more });
  const TB = GPUTextureUsage.TEXTURE_BINDING, SB = GPUTextureUsage.STORAGE_BINDING, RA = GPUTextureUsage.RENDER_ATTACHMENT, CD = GPUTextureUsage.COPY_DST;
  const noise = tex([G.noise, G.noise, G.noise], 'rgba8snorm', TB | SB, { dimension: '3d' });
  const map = tex([G.mapP, G.mapR], F16, TB | SB), vol = tex([G.nr, G.np, G.nz], F16, TB | SB, { dimension: '3d' }), lit = tex([G.nr, G.np, G.na], F16, TB | SB, { dimension: '3d' }), rough = tex([G.nr, G.np], F16, TB | SB), skin = tex([G.nr, G.np], F16, TB | SB);
  const man = await get('data/wakes.json').then((r) => r.json());
  const wakes = tex([man.angles, man.rings, man.layers], 'rg16float', TB | CD); wakes.asArray = true;
  dev.queue.writeTexture({ texture: wakes }, await get('data/wakes.bin').then((r) => r.arrayBuffer()), { bytesPerRow: man.angles * 4, rowsPerImage: man.rings }, [man.angles, man.rings, man.layers]);
  const store = (size, more = 0) => dev.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | more }), mean = store(man.mean.length * 4), lamps = store(96), tiles_ = store(MOST_TILES * 16), clocks = store(LEVELS * 192), strokes = store(65536 * 32), args = store(16, GPUBufferUsage.INDIRECT), worlds = store(512 * 64); dev.queue.writeBuffer(mean, 0, new Float32Array(man.mean));
  // the clouds behind, a tile at a time so that no picture has to wait for them
  const sky = tex([G.sky, G.sky, 6], F16, TB | SB); sky.asCube = true; const TS = 128, tiles = [];
  for (let f = 0; f < 6; f++) for (let y = 0; y < G.sky; y += TS) for (let x = 0; x < G.sky; x += TS) tiles.push([f, x, y, G.sky]);
  const tbuf = dev.createBuffer({ size: tiles.length * 256, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST }); tiles.forEach((t, i) => dev.queue.writeBuffer(tbuf, i * 256, new Uint32Array(t)));
  let tilesDone = 0; const NB = dev.createBindGroup({ layout: P.nebula.l, entries: [{ binding: 0, resource: noise.createView() }, { binding: 1, resource: { buffer: tbuf, size: 16 } }, { binding: 2, resource: sky.createView({ dimension: '2d-array' }) }] });
  const { data: starData, count: starCount } = makeStars(); const starBuf = dev.createBuffer({ size: starData.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST }); dev.queue.writeBuffer(starBuf, 0, starData);
  { const e = dev.createCommandEncoder(), p = e.beginComputePass(); p.setPipeline(P.noise.p); p.setBindGroup(0, g0); p.setBindGroup(1, bind(P.noise, noise)); p.dispatchWorkgroups(G.noise / 4, G.noise / 4, G.noise / 4); p.end(); dev.queue.submit([e.finish()]); }
  const B = { map: bind(P.map, wakes, noise, map, { buffer: mean }), veil: bind(P.veil, vol, { buffer: lamps }), volume: bind(P.volume, map, noise, vol), light: bind(P.light, vol, lit), skin: bind(P.skin, vol, rough), smooth: bind(P.smooth, rough, skin), march: bind(P.march, vol, lit, noise, map), sky: bind(P.sky, sky), stars: bind(P.stars, { buffer: starBuf }), paths: bind(P.paths, { buffer: worlds }), marks: bind(P.marks, { buffer: worlds }) };

  // ---- things that follow the size of the window ----
  let R = null, W = 0, H = 0, n = 0, fresh = true, prevVP = null, prevYears = null, prevTurn = 0, owed = 3, was = '';
  function resize(w, h, share = opts.share ?? 0.5) {
    W = w; H = h; canvas.width = w; canvas.height = h; const vw = Math.ceil(w * share), vh = Math.ceil(h * share), rw = Math.ceil(vw * (opts.rays ?? 0.5)), rh = Math.ceil(vh * (opts.rays ?? 0.5));
    const rt = (x, y) => tex([Math.max(1, x), Math.max(1, y)], F16, TB | RA);
    R = { rays: [rw, rh], m: [rt(rw, rh), rt(rw, rh)], a: [[rt(vw, vh), rt(vw, vh)], [rt(vw, vh), rt(vw, vh)]], back: rt(w, h), full: rt(w, h), dn: [], up: [] };
    let x = w, y = h; for (let i = 0; i < 7; i++) { x = x >> 1; y = y >> 1; R.dn.push(rt(x, y)); R.up.push(rt(x, y)); }
    R.g = [0, 1].map((i) => bind(P.gather, R.m[0], R.m[1], R.a[1 - i][0], R.a[1 - i][1]));
    R.j = [0, 1].map((i) => bind(P.join, R.back, R.a[i][0], R.a[i][1], R.a[i][0], { buffer: lamps }, noise));
    R.db = R.dn.map((_, i) => { const s = i ? R.dn[i - 1] : R.full; return bind(P.down, s, s, s, s); });
    R.ub = R.dn.map((_, i) => i === 6 ? null : bind(P.up, i === 5 ? R.dn[6] : R.up[i + 1], R.dn[i], R.dn[i], R.dn[i]));
    R.s = bind(P.show, R.full, R.up[0], R.full, R.full); R.tone = rt(w >> 1, h >> 1); R.t = bind(P.tone, R.full, R.up[0], R.full, { buffer: lamps }); R.l = bind(P.lay, R.full, R.up[0], R.dn[1], { buffer: lamps });
    R.p = [0, 1].map((i) => bind(P.pick, { buffer: tiles_ }, { buffer: clocks }, skin, R.a[i][0], R.a[i][1], { buffer: strokes }, { buffer: args })); R.n = bind(P.lines, { buffer: strokes }, skin, R.tone, R.tone); fresh = true;
  }

  const pass = (e, pipe, group, views, count = 3, inst = 1, load = 'clear', name = '') => {
    const p = e.beginRenderPass({ ...(name ? stamp(name) : {}), colorAttachments: views.map((v) => ({ view: v.createView(), loadOp: load, storeOp: 'store', clearValue: [0, 0, 0, 0] })) });
    p.setPipeline(pipe.p); p.setBindGroup(0, g0); p.setBindGroup(1, group); p.draw(count, inst); p.end();
  };

  // view: { eye, target, up, fov } in astronomical units. knobs change the look without touching the state.
  function frame(years, view, seconds, knobs = {}, going) {
    const s = state(years, going), turn = view.turn ?? 0, whirl = Math.abs(((turn - prevTurn) / (2 * Math.PI) % 1 + 1.5) % 1 - 0.5); const k = { exposure: 140, even: 0.36, bloom: 0.05, grain: 0.012, opacity: 3, keep: 0.9, sky: 0.16, calm: 0, ext: 0.32, ragged: 2.6, haze: 0.0015, streaks: 2.2, red: 0.9, contrast: 1.4, colour: 1.45, relief: 0.6, stride: 0.8, glare: 1, bounce: 0.35, soak: 0.003, soakHot: 0.015, still: false, ink: false, apart: 3.4, thin: 0.5, thick: 3.6, bunch: 0.05, tones: 9, steps: 0.6, wash: 0.8, ...knobs };
    const cam = camera(view, W / H); let o = 0; const put = (...v) => { for (const x of v) U[o++] = x; };
    put(...cam.vp, ...(prevVP ?? cam.vp)); put(...cam.r, cam.tx, ...cam.u, cam.ty, ...cam.f, 0, ...view.eye, years - (prevYears ?? years)); prevYears = years;
    const jx = halton(n % 64 + 1, 2) - 0.5, jy = halton(n % 64 + 1, 3) - 0.5;
    put(W, H, 1 / W, 1 / H); put(jx, jy, n % 4096, fresh ? 0 : k.still ? n / (n + 1) : k.keep); put(s.m, seconds, k.calm, k.still ? 1 : 0);
    const c = blackbody(s.sun.T); const y = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; put(...c.map((x) => x / y * s.sun.L), s.sun.R);
    put(s.fine, s.pebbles, s.thick, s.flare); put(s.inner, s.outer, s.innerEdge, s.snow); put(Math.log(0.07), Math.log(110), 0.34, k.opacity);
    put(k.exposure, k.even, k.bloom, k.grain);
    const d = norm([-0.55, 0.62, 0.56]); put(...d, 0); const e = 1.6e-3 * k.ext; put(0.62 * e, 0.86 * e, 1.35 * e, 0); put(0, 0, 0, k.sky / (1 + (whirl * 400) ** 2)); put(k.ragged, k.haze, k.streaks, k.red, k.contrast, k.colour, k.relief, k.stride, k.glare, 0, 0, 0, k.bounce, k.soak, k.soakHot, 0);
    for (let i = 0; i < 5; i++) { const p = s.planets[i]; if (p) put(p.r, p.phase, p.stage, p.glow, ...p.pos, p.radius, p.arc, 0, 0, 0); else put(...new Array(12).fill(0)); }
    put(turn, fresh ? 0 : wrap(turn - prevTurn) * s.ages, 0, 0); prevTurn = turn;
    for (const r of s.rings) put(...r); for (const w of s.weight) put(...w); put(k.ink ? k.apart : 0, k.thin, k.thick, s.fast, k.bunch, k.tones, k.steps, k.wash); put(...(view.ring ?? [0, 0, 0, 0])); for (let i = 0; i < 2; i++) put(...(view.quiet?.[i] ?? [0, 0, 0, 0]));
    if (o > 512) throw new Error('uniforms'); dev.queue.writeBuffer(ubuf, 0, UB);
    const i = n & 1, en = dev.createCommandEncoder();
    const go = (name, q, b, ...x) => { const p = en.beginComputePass(stamp(name)); p.setBindGroup(0, g0); p.setPipeline(q.p); p.setBindGroup(1, b); p.dispatchWorkgroups(...x); p.end(); };
    if (timed && !tq.busy) tq.names = [];
    if (tilesDone < tiles.length && k.sky > 0) { const p = en.beginComputePass(); p.setBindGroup(0, g0); p.setPipeline(P.nebula.p); for (let q = 0; q < (opts.skyRate ?? 6) && tilesDone < tiles.length; q++) { p.setBindGroup(1, NB, [tilesDone++ * 256]); p.dispatchWorkgroups(TS / 8, TS / 8); } p.end(); }
    // The dust is worked out again only when the date has changed. In ink, while the date goes slowly, its light and its surface follow one picture later, turn about, which cannot be seen.
    const now = [years, turn, going?.pace, going?.rest, k.ink, k.opacity, k.ragged, k.streaks, k.stride].join(); if (now !== was || fresh) { was = now; owed = 3; }
    const work = !k.hold && (!k.ink || owed > 0), whole = !k.ink || Math.abs(going?.pace ?? 0) > 3 * (going?.rest ?? 0.28), dust = fresh || (work && (whole || n % 2 === 0)), after = fresh || (work && (whole || n % 2 === 1)); if (work) owed--;
    if (dust) { go('map', P.map, B.map, G.mapP / 8, G.mapR / 8); go('volume', P.volume, B.volume, Math.ceil(G.nr / 8), Math.ceil(G.np / 8), G.nz); } if (after) { go('light', P.light, B.light, Math.ceil(G.np / 4), Math.ceil(G.na / 4)); if (k.ink) { go('skin', P.skin, B.skin, G.nr / 8, G.np / 8); go('smooth', P.smooth, B.smooth, G.nr / 8, G.np / 8); } } go('veil', P.veil, B.veil, 1);
    pass(en, P.march, B.march, R.m, 3, 1, 'clear', 'march'); pass(en, P.gather, R.g[i], R.a[i], 3, 1, 'clear', 'gather');
    pass(en, P.sky, B.sky, [R.back], 3, 1, 'clear', 'sky'); if (starCount) pass(en, P.stars, B.stars, [R.back], 4, starCount, 'load', 'stars');
    pass(en, P.join, R.j[i], [R.full], 3, 1, 'clear', 'join');
    for (let q = 0; q < 7; q++) pass(en, P.down, R.db[q], [R.dn[q]], 3, 1, 'clear', q ? '' : 'down');
    for (let q = 5; q >= 0; q--) pass(en, P.up, R.ub[q], [R.up[q]]);
    const out = opts.grab ? (R.out ??= tex([W, H], fmt, RA | GPUTextureUsage.COPY_SRC)) : ctx.getCurrentTexture(); 
    if (!k.ink) pass(en, P.show, R.s, [out], 3, 1, 'clear', 'show');
    else {
      const { tiles: list, n: many } = tilesFor(cam, view.eye, H, k.apart, s.inner * (1 - s.innerEdge), s.outer * 2.6); dev.queue.writeBuffer(tiles_, 0, list, 0, many * 4); dev.queue.writeBuffer(clocks, 0, clocksFor(years)); dev.queue.writeBuffer(args, 0, new Uint32Array([30, 0, 0, 0])); api.tiles = many;
      pass(en, P.tone, R.t, [R.tone]); if (many) go('pick', P.pick, R.p[i], many);
      const p = en.beginRenderPass({ ...stamp('draw'), colorAttachments: [{ view: out.createView(), loadOp: 'clear', storeOp: 'store', clearValue: [0, 0, 0, 1] }] }); p.setBindGroup(0, g0);
      p.setPipeline(P.lay.p); p.setBindGroup(1, R.l); p.draw(3); p.setPipeline(P.lines.p); p.setBindGroup(1, R.n); p.drawIndirect(args, 0);
      if (view.worlds?.n) { dev.queue.writeBuffer(worlds, 0, view.worlds.list, 0, view.worlds.n * 16); p.setPipeline(P.paths.p); p.setBindGroup(1, B.paths); p.draw(322, view.worlds.n); p.setPipeline(P.marks.p); p.setBindGroup(1, B.marks); p.draw(4, view.worlds.n); }
      p.end();
    }
    if (timed && !tq.busy) { en.resolveQuerySet(TQ, 0, tq.names.length * 2, tq.r, 0); en.copyBufferToBuffer(tq.r, 0, tq.m, 0, 512); }
    dev.queue.submit([en.finish()]);
    if (timed && !tq.busy) { tq.busy = true; tq.m.mapAsync(GPUMapMode.READ).then(() => { const a = new BigInt64Array(tq.m.getMappedRange()); tq.names.forEach((x, q) => { const v = Number(a[q * 2 + 1] - a[q * 2]) / 1e6; tq.ms[x] = +((tq.ms[x] ?? v) * 0.8 + v * 0.2).toFixed(2); }); tq.m.unmap(); tq.busy = false; }); } api.vp = prevVP = cam.vp; n++; fresh = false; return s;
  }
  async function grab() {                                        // the last picture, as rows of RGBA
    const bpr = Math.ceil(W * 4 / 256) * 256, b = dev.createBuffer({ size: bpr * H, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }); const e = dev.createCommandEncoder();
    e.copyTextureToBuffer({ texture: R.out }, { buffer: b, bytesPerRow: bpr }, [W, H]); dev.queue.submit([e.finish()]); await b.mapAsync(GPUMapMode.READ);
    const a = new Uint8Array(b.getMappedRange()), o = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) o.set(a.subarray(y * bpr, y * bpr + W * 4), y * W * 4); b.unmap(); return new ImageData(o, W, H);
  }
  const api = { dev, times: tq?.ms, ready: () => tilesDone >= tiles.length, frame, resize, grab, errors, restart() { fresh = true; n = 0; }, get size() { return [W, H]; } };
  return api;
}

function makeStars() {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; const N = 9000, a = new Float32Array(N * 8);
  for (let i = 0; i < N; i++) {
    let z = rnd() * 2 - 1, p = rnd() * 6.2832; if (i < 1400) { z = 0.35 + (rnd() + rnd() + rnd() - 1.5) * 0.55; p = 2.3 + (rnd() + rnd() + rnd() - 1.5) * 1.1; z = Math.max(-1, Math.min(1, z)); }
    const q = Math.sqrt(1 - z * z), T = 2900 + 9000 * Math.pow(rnd(), 4) + (rnd() < 0.04 ? 14000 : 0), c = blackbody(T), y = Math.max(c[0], c[1], c[2]);
    const f = 0.0035 * Math.pow(rnd() + 4e-4, -0.85) * (T > 12000 ? 4 : 1); a.set([q * Math.cos(p), q * Math.sin(p), z, f, c[0] / y, c[1] / y, c[2] / y, 0], i * 8);
  }
  return { data: a, count: N };
}
export function blackbody(T) { return [0.610, 0.546, 0.460].map((l) => { const a = 14387.77 / l; return (Math.exp(a / 5772) - 1) / (Math.exp(a / T) - 1); }); }
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const norm = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function camera(v, aspect) {
  const f = norm(v.target.map((x, i) => x - v.eye[i])), r = norm(cross(f, v.up ?? [0, 0, 1])), u = cross(r, f), ty = Math.tan((v.fov ?? 40) * Math.PI / 360), tx = ty * aspect, e = v.eye;
  // clip x and y with w the distance ahead; depth is not used here
  const vp = [r[0] / tx, u[0] / ty, 0, f[0], r[1] / tx, u[1] / ty, 0, f[1], r[2] / tx, u[2] / ty, 0, f[2], -dot(r, e) / tx, -dot(u, e) / ty, 0, -dot(f, e)];
  return { f, r, u, tx, ty, vp };
}
