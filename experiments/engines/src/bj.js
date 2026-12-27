import { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine';
import '@babylonjs/core/Engines/WebGPU/Extensions/index';
import { Scene } from '@babylonjs/core/scene';
import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { CascadedShadowGenerator } from '@babylonjs/core/Lights/Shadows/cascadedShadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import '@babylonjs/core/Meshes/thinInstanceMesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { StorageBuffer } from '@babylonjs/core/Buffers/storageBuffer';
import { UniformBuffer } from '@babylonjs/core/Materials/uniformBuffer';
import { ComputeShader } from '@babylonjs/core/Compute/computeShader';
import { Constants } from '@babylonjs/core/Engines/constants';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector';
import { eye, isTree, loadRome, measure, models, q, SIZE, STEP, SUN } from './rome.js';
import { GRADES } from './merge.js';
const t0 = performance.now(), [W, H] = SIZE, view = q.get('view') ?? 'roofs', canvas = document.querySelector('canvas'); canvas.width = W; canvas.height = H; canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
const engine = new WebGPUEngine(canvas, { antialias: true, enableAllFeatures: true, setMaximumLimits: true, useReverseDepthBuffer: true, audioEngine: false }); await engine.initAsync(); engine.compatibilityMode = q.get('compat') === '1';
const scene = new Scene(engine); scene.useRightHandedSystem = true; const C = (h) => Color3.FromHexString(h);
scene.clearColor = Color4.FromColor3(C('#b9cbd8')); scene.fogMode = Scene.FOGMODE_EXP2; scene.fogColor = C('#b9cbd8'); scene.fogDensity = 0.00006; scene.skipPointerMovePicking = true;
const cam = new TargetCamera('eye', Vector3.Zero(), scene);
const sky = new HemisphericLight('sky', new Vector3(0, 1, 0), scene); sky.intensity = 0.55; sky.diffuse = C('#dfe9f2'); sky.groundColor = C('#8a7a62'); sky.specular = Color3.Black();
const sun = new DirectionalLight('sun', new Vector3(-SUN[0], -SUN[1], -SUN[2]), scene); sun.intensity = 1.05; sun.diffuse = C('#ffe9c8'); sun.specular = Color3.Black(); sun.position = new Vector3(...SUN).scale(4000);
const rome = await loadRome(), t1 = performance.now(), N = rome.count, M = models.length;
const mesh = (name, m, mat) => { const o = new Mesh(name, scene), d = new VertexData(); d.positions = m.at; d.normals = m.no; const c = new Float32Array(m.co); for (let i = 3; i < c.length; i += 4) c[i] = 1; d.colors = c; d.indices = m.ix; d.applyToMesh(o, false); o.material = mat; o.receiveShadows = true; o.alwaysSelectAsActiveMesh = true; o.isPickable = false; o.hasVertexAlpha = false; o.freezeWorldMatrix(); o.doNotSyncBoundingInfo = true; return o; };
const stuff = (two) => { const m = new StandardMaterial('stuff', scene); m.specularColor = Color3.Black(); m.backFaceCulling = !two; m.sideOrientation = 1; return m; };
const solid = stuff(false), leafy = stuff(true);
const grounds = rome.grounds.map((g, i) => mesh(`ground${i}`, g, solid));
let csm; if (q.get('shadow') !== '0') { csm = new CascadedShadowGenerator(2048, sun, true, cam); csm.numCascades = 4; csm.lambda = 0.6; csm.shadowMaxZ = view === 'land' ? 6000 : 2500; csm.usePercentageCloserFiltering = true; csm.stabilizeCascades = true; csm.bias = 0.003; csm.normalBias = 0.02; csm.depthClamp = true; csm.autoCalcDepthBounds = false; }
// ---- the chip culls, and writes the place of every copy that is to be drawn
const packed = new Float32Array(N * 12), many = new Uint32Array(M); for (let i = 0; i < N; i++) { const a = i * STEP, r = rome.things; packed.set([r[a], r[a + 1], r[a + 2], r[a + 3] + Math.PI / 2, r[a + 4], r[a + 5], r[a + 6], r[a + 7], r[a + 8], r[a + 9], r[a + 10], 0], a); many[r[a + 7]]++; }
const F = Constants, W_ = F.BUFFER_CREATIONFLAG_WRITE, things = new StorageBuffer(engine, packed.byteLength, W_); things.update(packed);
const kinds = new StorageBuffer(engine, M * 32, W_), kb = new ArrayBuffer(M * 32), kf = new Float32Array(kb), ku = new Uint32Array(kb), parts = models.map((f) => GRADES.map((g) => f(g))); let first = 0;
const where = parts.map(([m], k) => { let y0 = 1e9, y1 = -1e9, r = 0; for (let i = 1; i < m.at.length; i += 3) { y0 = Math.min(y0, m.at[i]); y1 = Math.max(y1, m.at[i]); } const y = (y0 + y1) / 2; for (let i = 0; i < m.at.length; i += 3) r = Math.max(r, Math.hypot(m.at[i], m.at[i + 1] - y, m.at[i + 2])); const f = first; kf[k * 8] = y; kf[k * 8 + 1] = r; ku[k * 8 + 4] = f; ku[k * 8 + 5] = many[k]; first += many[k] * 3; return f; }); kinds.update(new Uint8Array(kb));
const worlds = new StorageBuffer(engine, first * 2 * 64, F.BUFFER_CREATIONFLAG_VERTEX | W_), draws = new StorageBuffer(engine, M * 6 * 20, F.BUFFER_CREATIONFLAG_INDIRECT | F.BUFFER_CREATIONFLAG_READWRITE), args = new Uint32Array(M * 6 * 5);
const of_ = new UniformBuffer(engine, undefined, undefined, 'of'); for (let i = 0; i < 6; i++) of_.addUniform(`p${i}`, 4); of_.addUniform('eye', 4); of_.addUniform('light', 4); of_.addUniform('count', 4); of_.create();
const cull = new ComputeShader('cull', engine, { computeSource: `
struct Of { p: array<vec4f, 6>, eye: vec4f, light: vec4f, count: vec4f };
struct Model { ball: vec4f, first: vec4u };
@group(0) @binding(0) var<uniform> of_: Of;
@group(0) @binding(1) var<storage, read> things: array<vec4f>;
@group(0) @binding(2) var<storage, read> kinds: array<Model>;
@group(0) @binding(3) var<storage, read_write> worlds: array<mat4x4f>;
@group(0) @binding(4) var<storage, read_write> draws: array<atomic<u32>>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x; if (i >= u32(of_.count.x)) { return; }
  let a = things[i * 3u]; let b = things[i * 3u + 1u]; let k = u32(b.w); let m = kinds[k];
  let p = a.xyz + vec3f(0.0, m.ball.x * b.y, 0.0); let r = m.ball.y * max(b.x, max(b.y, b.z)); let d = distance(p, of_.eye.xyz); let size = r * of_.eye.w / max(d, 0.1);
  if (size < 0.8) { return; }
  let g = select(select(2u, 1u, size > 26.0), 0u, size > 120.0); var inside = true; for (var q = 0u; q < 6u; q++) { if (dot(of_.p[q], vec4f(p, 1.0)) < -r) { inside = false; } }
  let c = cos(a.w); let s = sin(a.w); let w = mat4x4f(vec4f(c * b.x, 0.0, -s * b.x, 0.0), vec4f(0.0, b.y, 0.0, 0.0), vec4f(s * b.z, 0.0, c * b.z, 0.0), vec4f(a.xyz, 1.0));
  if (inside) { let n = atomicAdd(&draws[(k * 3u + g) * 5u + 1u], 1u); worlds[m.first.x + g * m.first.y + n] = w; }
  if (d < of_.light.w && size > 2.0) { let n = atomicAdd(&draws[(${M * 3}u + k * 3u + g) * 5u + 1u], 1u); worlds[u32(of_.count.y) + m.first.x + g * m.first.y + n] = w; }
}` }, { bindingsMapping: { of_: { group: 0, binding: 0 }, things: { group: 0, binding: 1 }, kinds: { group: 0, binding: 2 }, worlds: { group: 0, binding: 3 }, draws: { group: 0, binding: 4 } } });
cull.setUniformBuffer('of_', of_); cull.setStorageBuffer('things', things); cull.setStorageBuffer('kinds', kinds); cull.setStorageBuffer('worlds', worlds); cull.setStorageBuffer('draws', draws);
const rows = [0, 1, 2, 3].map((i) => new VertexBuffer(engine, worlds.getBuffer(), `world${i}`, { updatable: false, stride: 16, instanced: true, offset: i * 4, size: 4 }));
parts.forEach((list, k) => list.forEach((m, g) => {
  const o = mesh(`m${k}.${g}`, m, isTree(k) ? leafy : solid); o.thinInstanceSetBuffer('matrix', new Float32Array(Matrix.Identity().asArray()), 16, true); for (const r of rows) o.setVerticesBuffer(r, false); csm?.addShadowCaster(o, false);
  const s = k * 3 + g; for (const half of [0, 1]) { const at = (half * M * 3 + s) * 5; args.set([m.ix.length, 0, 0, 0, half * first + where[k] + g * many[k]], at); }
  o.subMeshes[0].setIndirectDrawBuffer(draws.getBuffer(), s * 20, cam.renderPassId); o._s = s;
}));
const bindShadows = () => { const ids = csm?.getShadowMap()?.renderPassIds; if (!ids) return; for (const o of scene.meshes) if (o._s !== undefined) for (const id of ids) o.subMeshes[0].setIndirectDrawBuffer(draws.getBuffer(), (M * 3 + o._s) * 20, id); };
bindShadows();
let at; const place = (t) => { const e = eye(view, t, rome.height); cam.fov = (e.fov * Math.PI) / 180; cam.minZ = e.near; cam.maxZ = e.far; cam.position.set(...e.at); cam.setTarget(new Vector3(...e.to)); at = e.at; };
const draw = (t) => {
  place(t); const vp = cam.getViewMatrix(true).multiply(cam.getProjectionMatrix(true)).m, col = (i) => [vp[i], vp[4 + i], vp[8 + i], vp[12 + i]], w = col(3);
  [[0, 1], [0, -1], [1, 1], [1, -1]].forEach(([i, s], k) => { const r = col(i), p = w.map((v, j) => v + s * r[j]), l = Math.hypot(p[0], p[1], p[2]); of_.updateFloat4(`p${k}`, ...p.map((v) => v / l)); }); of_.updateFloat4('p4', 0, 0, 0, 1e9); of_.updateFloat4('p5', 0, 0, 0, 1e9);
  of_.updateFloat4('eye', ...at, H / 2 / Math.tan((55 * Math.PI) / 360)); of_.updateFloat4('light', 0, 0, 0, view === 'land' ? 6000 : 2500); of_.updateFloat4('count', N, first, 0, 0); of_.update(); draws.update(args);
  engine.beginFrame(); cull.dispatch(Math.ceil(N / 64)); scene.render(); engine.endFrame();
};
const t2 = performance.now(); place(0); await scene.whenReadyAsync(); await cull.dispatchWhenReady(1); bindShadows(); draw(0); await engine._device.queue.onSubmittedWorkDone(); const t3 = performance.now();
globalThis.told = { how: 'babylon', view, things: N, load: Math.round(t1 - t0), make: Math.round(t2 - t1), first: Math.round(t3 - t2) };
const wait = async () => { const a = performance.now(); await engine._device.queue.onSubmittedWorkDone(); return performance.now() - a; };
if (q.get('measure')) Object.assign(globalThis.told, await measure(draw, { pictures: +(q.get('n') ?? 60), skip: +(q.get('skip') ?? 8), gpu: q.get('wait') ? wait : undefined }));
if (q.get('pic') !== '0') for (let i = 0; i < 4; i++) { await new Promise((f) => setTimeout(f, 60)); draw(0); globalThis.picture = canvas.toDataURL('image/png'); await engine._device.queue.onSubmittedWorkDone(); }
globalThis.told.memory = Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6);
if (q.get('dbg')) { const u = new Uint32Array((await draws.read(0, M * 120, undefined, true)).buffer); globalThis.told.counts = [...Array(M * 6)].map((_, i) => u[i * 5 + 1]); }
globalThis.done = true;
