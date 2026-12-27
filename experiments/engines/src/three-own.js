// Three.js again, this time with the same culling that the other two use: one mesh, two materials, and the chip decides.
import * as THREE from 'three/webgpu';
import { atomicAdd, atomicStore, attribute, cos, Fn, If, instanceIndex, Return, sin, storage, transformNormalToView, uint, uniform, uniformArray, varying, vec3, vec4 } from 'three/tsl';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { eye, loadRome, measure, q, SIZE, STEP, SUN } from './rome.js';
import { merge } from './merge.js';
import { shoot } from './shoot.js';
const t0 = performance.now(), [W, H] = SIZE, view = q.get('view') ?? 'roofs', year = +(q.get('t') ?? 100), all500 = q.get('block') === '1';
const canvas = document.querySelector('canvas');
const renderer = new THREE.WebGPURenderer({ canvas, antialias: q.get('aa') !== '0', reversedDepthBuffer: true });
renderer.setPixelRatio(+(q.get('dpr') ?? 1)); renderer.setSize(W, H); renderer.shadowMap.enabled = q.get('shadow') !== '0'; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
await renderer.init(); renderer.backend.device?.addEventListener?.('uncapturederror', (e) => console.log('GPU', e.error.message.slice(0, 700)));
const scene = new THREE.Scene(); scene.background = new THREE.Color('#b9cbd8'); scene.fog = new THREE.FogExp2('#b9cbd8', 0.00006);
const cam = new THREE.PerspectiveCamera(55, W / H, 0.1, 40000);
const sun = new THREE.DirectionalLight('#ffe9c8', 3.6); sun.position.set(...SUN).multiplyScalar(4000); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.near = 1; sun.shadow.camera.far = 12000; sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.08; sun.shadow.camera.layers.set(1);
if (q.get('shadow') !== '0') { const csm = new CSMShadowNode(sun, { cascades: 4, maxFar: view === 'land' ? 6000 : 2500, mode: 'practical', lightMargin: 400 }); csm.fade = true; sun.shadow.shadowNode = csm; }
scene.add(sun, new THREE.HemisphereLight('#bcd2e8', '#8a7a62', 1.5));
const rome = await loadRome(100, all500), N = rome.count, all = merge(rome.things, N), M = all.spans.length, t1 = performance.now();
const geo = (m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.at, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.no, 3)); g.setAttribute('stuffed', new THREE.BufferAttribute(m.co, 4)); g.setIndex(new THREE.BufferAttribute(m.ix, 1)); return g; };
const earth = new THREE.MeshStandardNodeMaterial({ roughness: 0.92 }); earth.colorNode = vec4(attribute('stuffed', 'vec4').xyz, 1);
for (const g of rome.grounds) { const o = new THREE.Mesh(geo(g), earth); o.receiveShadow = true; o.frustumCulled = false; scene.add(o); }
const packed = new Float32Array(N * 12); for (let i = 0; i < N; i++) { const a = i * STEP; for (let k = 0; k < 12; k++) packed[a + k] = rome.things[a + k]; packed[a + 3] += Math.PI / 2; packed[a + 11] = 0; }
const things = storage(new THREE.StorageBufferAttribute(packed, 4), 'vec4', N * 3).toReadOnly();
const kindsF = new Float32Array(M * 4); let first = 0; const where = all.many.map((n, k) => { const f = first; kindsF.set([all.ball[k][0], all.ball[k][1], f, n], k * 4); first += n * 3; return f; });
const kinds = storage(new THREE.StorageBufferAttribute(kindsF, 4), 'vec4', M).toReadOnly();
const seenA = new THREE.StorageBufferAttribute(new Uint32Array(first * 2), 1), seenW = storage(seenA, 'uint', first * 2), seen = storage(seenA, 'uint', first * 2).toReadOnly();
const args = new Uint32Array(M * 3 * 5 * 2); for (let half = 0; half < 2; half++) for (let k = 0; k < M; k++) for (let g = 0; g < 3; g++) { const [f, n] = all.spans[k][g]; args.set([n, 0, f, 0, (half ? first : 0) + where[k] + g * all.many[k]], (half * M * 3 + k * 3 + g) * 5); }
const drawsA = new THREE.IndirectStorageBufferAttribute(args, 5), draws = storage(drawsA, 'uint', args.length).toAtomic();
const planes = uniformArray([...Array(6)].map(() => new THREE.Vector4()), 'vec4'), eyeU = uniform(new THREE.Vector4()), reach = uniform(view === 'land' ? 6000 : 2500), when = uniform(year);
// ---- which things are in view, at this date, and in which grade
const wipe = Fn(() => { atomicStore(draws.element(instanceIndex.mul(5).add(1)), uint(0)); })().compute(M * 6);
const cull = Fn(() => {
  const i = instanceIndex, a = things.element(i.mul(3)).toVar(), b = things.element(i.mul(3).add(1)).toVar(), c = things.element(i.mul(3).add(2)).toVar();
  If(when.lessThan(c.x).or(when.greaterThanEqual(c.y)), () => { Return(); });
  const k = uint(b.w).toVar(), m = kinds.element(k).toVar(), s = b.x.max(b.y).max(b.z), p = a.xyz.add(vec3(0, m.x.mul(b.y), 0)).toVar(), r = m.y.mul(s).toVar();
  const d = p.distance(eyeU.xyz).toVar(), size = r.mul(eyeU.w).div(d.max(0.1)).toVar();
  If(size.lessThan(0.8), () => { Return(); });
  const g = size.greaterThan(120).select(uint(0), size.greaterThan(26).select(uint(1), uint(2))).toVar();
  let inside = planes.element(0).dot(vec4(p, 1)).greaterThan(r.negate()); for (let j = 1; j < 6; j++) inside = inside.and(planes.element(j).dot(vec4(p, 1)).greaterThan(r.negate()));
  const slot = k.mul(3).add(g).toVar(), base = uint(m.z).add(g.mul(uint(m.w))).toVar();
  If(inside, () => { const n = atomicAdd(draws.element(slot.mul(5).add(1)), uint(1)).toVar(); seenW.element(base.add(n)).assign(i); });
  If(d.lessThan(reach).and(size.greaterThan(2)), () => { const n = atomicAdd(draws.element(slot.add(M * 3).mul(5).add(1)), uint(1)).toVar(); seenW.element(base.add(n).add(first)).assign(i); });
})().compute(N, [64]);
// ---- one large mesh, drawn by the chip's own lists
const big = geo(all), dressed = (side) => {
  const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, side }), i = seen.element(instanceIndex).mul(3), a = things.element(i), b = things.element(i.add(1)), e = things.element(i.add(2)), c = cos(a.w), s = sin(a.w);
  const at = attribute('position', 'vec3'), no = attribute('normal', 'vec3'), l = at.mul(b.xyz), n = no.div(b.xyz);
  m.positionNode = vec3(c.mul(l.x).add(s.mul(l.z)), l.y, c.mul(l.z).sub(s.mul(l.x))).add(a.xyz);
  m.normalNode = varying(transformNormalToView(vec3(c.mul(n.x).add(s.mul(n.z)), n.y, c.mul(n.z).sub(s.mul(n.x))))).normalize();
  m.colorNode = vec4(attribute('stuffed', 'vec4').xyz.mul(varying(e.z.mul(0.28).add(0.86))), 1); return m;
};
const slots = (half, from, n) => [...Array(n)].map((_, i) => (half * M * 3 + from * 3 + i) * 20);
for (const [side, from, n] of [[THREE.FrontSide, 0, 14 * 3], [THREE.DoubleSide, 14, 9 * 3], [THREE.FrontSide, 23, (M - 23) * 3]]) {
  const mat = dressed(side);
  for (const half of [0, 1]) { const g = new THREE.BufferGeometry(); g.attributes = big.attributes; g.index = big.index; g.setIndirect(drawsA, slots(half, from, n)); const o = new THREE.Mesh(g, mat); o.frustumCulled = false; o.castShadow = half === 1; o.receiveShadow = true; o.layers.set(half); scene.add(o); }
}
const t2 = performance.now(), VP = new THREE.Matrix4();
const place = (t) => { const e = eye(view, t, rome.height); cam.fov = e.fov; cam.near = e.near; cam.far = e.far; cam.position.set(...e.at); cam.lookAt(...e.to); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const v = VP.elements, row = (i) => [v[i], v[4 + i], v[8 + i], v[12 + i]], r3 = row(3);
  [[0, 1], [0, -1], [1, 1], [1, -1]].forEach(([i, s], k) => { const r = row(i), p = r3.map((x, j) => x + s * r[j]), l = Math.hypot(p[0], p[1], p[2]); planes.array[k].set(...p.map((x) => x / l)); });
  planes.array[4].set(0, 0, 0, 1); planes.array[5].set(0, 0, 0, 1); eyeU.value.set(...e.at, H / 2 / Math.tan((55 * Math.PI) / 360)); };
const draw = (t) => { place(t); renderer.compute([wipe, cull]); renderer.render(scene, cam); };
draw(0); await renderer.backend.device?.queue.onSubmittedWorkDone(); const t4 = performance.now();
globalThis.told = { how: 'three own', view, year, things: N, load: Math.round(t1 - t0), make: Math.round(t2 - t1), first: Math.round(t4 - t2) };
if (q.get('drag')) { const own = []; for (let i = 0; i < 24; i++) { when.value = -100 + (i * 500) / 23; await new Promise((f) => requestAnimationFrame(f)); const a = performance.now(); draw(0); own.push(performance.now() - a); await renderer.backend.device.queue.onSubmittedWorkDone(); } globalThis.told.drag = own.map((x) => +x.toFixed(1)); when.value = year; }
const wait = async () => { const a = performance.now(); await renderer.backend.device.queue.onSubmittedWorkDone(); return performance.now() - a; };
if (q.get('measure')) Object.assign(globalThis.told, await measure(draw, { skip: +(q.get('skip') ?? 8), gpu: q.get('wait') ? wait : undefined }));
Object.assign(globalThis.told, { calls: renderer.info.render.drawCalls, memory: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6), gpuMemory: renderer.info.memory });
if (q.get('pic') !== '0') { draw(0); await renderer.backend.device?.queue.onSubmittedWorkDone(); globalThis.picture = await shoot(renderer, () => { renderer.compute([wipe, cull]); renderer.render(scene, cam); }, W, H); }
globalThis.done = true;
