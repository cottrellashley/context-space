import * as pc from 'playcanvas';
import { eye, loadRome, measure, q, SIZE, STEP, SUN } from './rome.js';
import { CULL_BODY, merge } from './merge.js';
const t0 = performance.now(), [W, H] = SIZE, view = q.get('view') ?? 'roofs', canvas = document.querySelector('canvas');
const device = await pc.createGraphicsDevice(canvas, { deviceTypes: [pc.DEVICETYPE_WEBGPU], antialias: true });
device.maxPixelRatio = +(q.get('dpr') ?? 1); device.maxIndirectDrawCount = 1024;
const o = new pc.AppOptions(); o.graphicsDevice = device; o.componentSystems = [pc.RenderComponentSystem, pc.CameraComponentSystem, pc.LightComponentSystem]; o.resourceHandlers = [];
const app = new pc.AppBase(canvas); app.init(o); app.setCanvasFillMode(pc.FILLMODE_NONE, W, H); app.setCanvasResolution(pc.RESOLUTION_FIXED, W, H);
const col = (h) => new pc.Color().fromString(h);
app.scene.ambientLight = new pc.Color(0.62, 0.64, 0.66); app.scene.fog.type = pc.FOG_EXP2; app.scene.fog.color = col('#b9cbd8'); app.scene.fog.density = 0.00006;
const year = +(q.get('t') ?? 100), rome = await loadRome(100, q.get('block') === '1'), t1 = performance.now(), all = merge(rome.things, rome.count);
const mesh = (m) => { const g = new pc.Mesh(device); g.setPositions(m.at); g.setNormals(m.no); g.setColors(m.co, 4); g.setIndices(m.ix); g.update(pc.PRIMITIVE_TRIANGLES); return g; };
const stuff = (cull) => { const m = new pc.StandardMaterial(); m.diffuseVertexColor = true; m.diffuseVertexColorChannel = 'rgb'; m.gloss = 0.08; m.useMetalness = false; m.specular = new pc.Color(0.04, 0.04, 0.04); m.cull = cull; m.update(); return m; };
const root = new pc.Entity(); app.root.addChild(root);
const earth = stuff(pc.CULLFACE_BACK), put = (instances) => { const e = new pc.Entity(); e.addComponent('render', { meshInstances: instances, castShadows: false }); root.addChild(e); return e; };
put(rome.grounds.map((g) => { const i = new pc.MeshInstance(mesh(g), earth); i.cull = false; i.castShadows = false; return i; })).render.castShadows = false;
// ---- all houses and trees: one mesh, two materials, and the graphics chip decides what is drawn
const N = rome.count, storage = (data, usage = 0) => { const b = new pc.StorageBuffer(device, data.byteLength ?? data, pc.BUFFERUSAGE_COPY_DST | usage); if (data.byteLength) b.write(0, data); return b; };
const packed = new Float32Array(N * 12); for (let i = 0; i < N; i++) { const a = i * STEP; packed.set([rome.things[a], rome.things[a + 1], rome.things[a + 2], rome.things[a + 3] + Math.PI / 2, rome.things[a + 4], rome.things[a + 5], rome.things[a + 6], rome.things[a + 7], rome.things[a + 8], rome.things[a + 9], rome.things[a + 10], 0], a); }
const things = storage(packed), kinds = new ArrayBuffer(all.spans.length * 32), kf = new Float32Array(kinds), ku = new Uint32Array(kinds); let first = 0;
const where = all.many.map((n, k) => { const f = first; kf[k * 8] = all.ball[k][0]; kf[k * 8 + 1] = all.ball[k][1]; ku[k * 8 + 4] = f; ku[k * 8 + 5] = n; first += n * 3; return f; });
const kindsB = storage(new Uint8Array(kinds)), seen = storage(first * 2 * 4), M = all.spans.length;
const place = `
attribute vertex_position: vec4f;
uniform matrix_viewProjection: mat4x4f;
fn getLocalPosition(p: vec3f) -> vec3f { return p; }
var<storage, read> things: array<vec4f>;
var<storage, read> seen: array<u32>;
fn getModelMatrix() -> mat4x4f {
  let i = seen[pcInstanceIndex] * 3u; let a = things[i]; let b = things[i + 1u]; let c = cos(a.w); let s = sin(a.w);
  return mat4x4f(vec4f(c * b.x, 0.0, -s * b.x, 0.0), vec4f(0.0, b.y, 0.0, 0.0), vec4f(s * b.z, 0.0, c * b.z, 0.0), vec4f(a.xyz, 1.0));
}`;
const turned = `
attribute vertex_normal: vec3f;
fn getLocalNormal(n: vec3f) -> vec3f { return n; }
fn getNormalMatrix(m: mat4x4f) -> mat3x3f { return mat3x3f(m[0].xyz / dot(m[0].xyz, m[0].xyz), m[1].xyz / dot(m[1].xyz, m[1].xyz), m[2].xyz / dot(m[2].xyz, m[2].xyz)); }
`;
const big = mesh(all), sorts = [stuff(pc.CULLFACE_BACK), stuff(pc.CULLFACE_NONE)].map((m) => { m.getShaderChunks(pc.SHADERLANGUAGE_WGSL).set('transformCoreVS', place); m.getShaderChunks(pc.SHADERLANGUAGE_WGSL).set('normalCoreVS', turned); m.shaderChunksVersion = pc.CHUNKAPI_2_8; m.setParameter('things', things); m.setParameter('seen', seen); m.update(); const i = new pc.MeshInstance(big, m); i.setInstancing(true); i.instancingCount = 1; i.cull = false; i.castShadows = true; return i; });
put(sorts).render.castShadows = true;
const F = (n, t) => new pc.UniformFormat(n, t);
const shader = new pc.Shader(device, { name: 'cull', shaderLanguage: pc.SHADERLANGUAGE_WGSL, cshader: `
struct Of { p0: vec4f, p1: vec4f, p2: vec4f, p3: vec4f, p4: vec4f, p5: vec4f, eye: vec4f, light: vec4f, count: u32, one: u32, two: u32, half: u32, when: vec4f };
struct Model { ball: vec4f, first: vec4u };
@group(0) @binding(0) var<uniform> ub: Of;
@group(0) @binding(1) var<storage, read> things: array<vec4f>;
@group(0) @binding(2) var<storage, read> kinds: array<Model>;
@group(0) @binding(3) var<storage, read_write> seen: array<u32>;
@group(0) @binding(4) var<storage, read_write> draws: array<atomic<u32>>;
${CULL_BODY.replace(/of_\.planes\[q\]/, 'planes[q]').replace('var inside', 'let planes = array<vec4f, 6>(ub.p0, ub.p1, ub.p2, ub.p3, ub.p4, ub.p5); var inside').replaceAll('of_.count.x', 'ub.count').replaceAll('of_.count.y', 'ub.one').replaceAll('of_.count.z', 'ub.two').replaceAll('of_.count.w', 'ub.half').replaceAll('of_.', 'ub.').replace('let a = things[i * 3u];', 'let c = things[i * 3u + 2u]; if (ub.when.x < c.x || ub.when.x >= c.y) { return; } let a = things[i * 3u];')}`,
  computeUniformBufferFormats: { ub: new pc.UniformBufferFormat(device, [...[0, 1, 2, 3, 4, 5].map((i) => F(`p${i}`, pc.UNIFORMTYPE_VEC4)), F('eye', pc.UNIFORMTYPE_VEC4), F('light', pc.UNIFORMTYPE_VEC4), F('count', pc.UNIFORMTYPE_UINT), F('one', pc.UNIFORMTYPE_UINT), F('two', pc.UNIFORMTYPE_UINT), F('half', pc.UNIFORMTYPE_UINT), F('when', pc.UNIFORMTYPE_VEC4)]) },
  computeBindGroupFormat: new pc.BindGroupFormat(device, [new pc.BindUniformBufferFormat('ub', pc.SHADERSTAGE_COMPUTE), new pc.BindStorageBufferFormat('things', pc.SHADERSTAGE_COMPUTE, true), new pc.BindStorageBufferFormat('kinds', pc.SHADERSTAGE_COMPUTE, true), new pc.BindStorageBufferFormat('seen', pc.SHADERSTAGE_COMPUTE), new pc.BindStorageBufferFormat('draws', pc.SHADERSTAGE_COMPUTE)]) });
const cull = new pc.Compute(device, shader, 'cull');
const cam = new pc.Entity(); cam.addComponent('camera', { clearColor: col('#b9cbd8'), fov: 55, nearClip: 0.1, farClip: 40000, toneMapping: pc.TONEMAP_ACES, gammaCorrection: pc.GAMMA_SRGB }); app.root.addChild(cam);
const sun = new pc.Entity(); sun.addComponent('light', { type: 'directional', color: col('#ffe9c8'), intensity: 1.15 * Math.PI / Math.PI * 3.2 / 3.2, castShadows: q.get('shadow') !== '0', numCascades: 4, cascadeDistribution: 0.6, shadowDistance: view === 'land' ? 6000 : 2500, shadowResolution: 4096, shadowType: pc.SHADOW_PCF3_32F, shadowBias: 0.3, normalOffsetBias: 0.08 }); app.root.addChild(sun);
sun.setPosition(0, 0, 0); sun.lookAt(-SUN[0], -SUN[1], -SUN[2]); sun.rotateLocal(90, 0, 0);
const args = new Uint32Array(M * 3 * 5 * 2), groups = [[], []];
for (let k = 0; k < M; k++) groups[all.trees[k] ? 1 : 0].push(k);
const order = groups.flat(); // solids first, trees after them, so that each material draws one run of slots
let at = 0, near = 0, when = year;
const view_ = (t) => { const e = eye(view, t, rome.height); cam.camera.fov = e.fov; cam.camera.nearClip = e.near; cam.camera.farClip = e.far; cam.setPosition(...e.at); cam.lookAt(...e.to); at = e.at; near = e.near; };
const cullNow = () => {
  const slot = device.getIndirectDrawSlot(M * 6);
  for (let half = 0; half < 2; half++) for (let k = 0; k < M; k++) for (let g = 0; g < 3; g++) { const s = (half * M * 3 + k * 3 + g) * 5, [f, n] = all.spans[k][g]; args[s] = n; args[s + 1] = 0; args[s + 2] = f; args[s + 3] = 0; args[s + 4] = (half ? first : 0) + where[k] + g * all.many[k]; }
  device.indirectDrawBuffer.write(slot * 20, args, 0, args.length);
  // solids are models 0..13 and 23.., trees 14..22: three runs of slots
  sorts[0].setIndirect(cam.camera, slot, M * 3); sorts[0].setIndirect(null, slot + M * 3, M * 3); sorts[1].setIndirect(cam.camera, slot + 14 * 3, 9 * 3); sorts[1].setIndirect(null, slot + M * 3 + 14 * 3, 9 * 3);
  const vp = new pc.Mat4().mul2(cam.camera.projectionMatrix, cam.camera.viewMatrix).data, row = (i) => [vp[i], vp[4 + i], vp[8 + i], vp[12 + i]], r3 = row(3);
  [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]].forEach(([i, s], k) => { const r = row(i), p = r3.map((v, j) => v + s * r[j]), l = Math.hypot(p[0], p[1], p[2]); cull.setParameter(`p${k}`, p.map((v) => v / l)); });
  cull.setParameter('eye', [...at, H / 2 / Math.tan((55 * Math.PI) / 360)]); cull.setParameter('light', [0, 0, 0, view === 'land' ? 6000 : 2500]); cull.setParameter('count', N); cull.setParameter('one', slot); cull.setParameter('two', slot + M * 3); cull.setParameter('half', first); cull.setParameter('when', [when, 0, 0, 0]);
  cull.setParameter('things', things); cull.setParameter('kinds', kindsB); cull.setParameter('seen', seen); cull.setParameter('draws', device.indirectDrawBuffer); cull.setupDispatch(Math.ceil(N / 64), 1, 1); device.computeDispatch([cull], 'cull');
};
app.autoRender = false; app.start(); const t2 = performance.now(); let time = 0;
app.on('update', () => { if (!app.renderNextFrame) return; view_(time); cullNow(); });
const draw = (t) => { time = t; app.renderNextFrame = true; app.tick(performance.now()); };
view_(0); draw(0); await device.wgpu.queue.onSubmittedWorkDone(); const t3 = performance.now();
globalThis.told = { how: 'playcanvas', view, things: N, load: Math.round(t1 - t0), make: Math.round(t2 - t1), first: Math.round(t3 - t2) };
if (q.get('drag')) { const own = []; for (let i = 0; i < 24; i++) { when = -100 + (i * 500) / 23; await new Promise((f) => requestAnimationFrame(f)); const a = performance.now(); draw(0); own.push(performance.now() - a); await device.wgpu.queue.onSubmittedWorkDone(); } globalThis.told.drag = own.map((x) => +x.toFixed(1)); when = year; }
const wait = async () => { const a = performance.now(); await device.wgpu.queue.onSubmittedWorkDone(); return performance.now() - a; };
if (q.get('measure')) Object.assign(globalThis.told, await measure(draw, { pictures: +(q.get('n') ?? 60), skip: +(q.get('skip') ?? 8), gpu: q.get('wait') ? wait : undefined }));
if (q.get('pic') !== '0') { for (let i = 0; i < 4; i++) { await new Promise((f) => setTimeout(f, 60)); draw(0); globalThis.picture = canvas.toDataURL('image/png'); await device.wgpu.queue.onSubmittedWorkDone(); } }
globalThis.told.memory = Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6); globalThis.told.stats = { calls: app.stats?.drawCalls?.total, vram: device._vram };
if (q.get('dbg')) { /* readback */ const b = await device.indirectDrawBuffer.read(0, M * 6 * 20, null, true); const u = new Uint32Array(b.buffer ?? b); globalThis.told.counts = [...Array(M * 6)].map((_, i) => u[i * 5 + 1]); }
globalThis.done = true;
