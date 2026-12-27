import * as THREE from 'three/webgpu';
import { attribute, vec4, float } from 'three/tsl';
import { CSMShadowNode } from 'three/addons/csm/CSMShadowNode.js';
import { MeshletDrawingPipeline } from 'three/addons/pipelines/MeshletDrawingPipeline.js';
import { eye, isTree, loadRome, measure, models, q, SIZE, STEP, SUN } from './rome.js';
import { shoot } from './shoot.js';
const t0 = performance.now(), [W, H] = SIZE, how = q.get('how') ?? 'meshlet', view = q.get('view') ?? 'roofs';
const canvas = document.querySelector('canvas');
const renderer = new THREE.WebGPURenderer({ canvas, antialias: q.get('aa') !== '0', reversedDepthBuffer: true, forceWebGL: how === 'webgl' });
renderer.setPixelRatio(+(q.get('dpr') ?? 1)); renderer.setSize(W, H); renderer.shadowMap.enabled = q.get('shadow') !== '0'; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
await renderer.init(); renderer.backend.device?.addEventListener?.('uncapturederror', (e) => console.log('GPU', e.error.message.slice(0, 700)));
if (how === 'meshlet') renderer.drawingPipeline = new MeshletDrawingPipeline({ lodThreshold: +(q.get('lod') ?? 1.5), shadowLodThreshold: 2, minScreenRadius: 0.8, dag: false });
const scene = new THREE.Scene(); scene.background = new THREE.Color('#b9cbd8'); scene.fog = new THREE.FogExp2('#b9cbd8', 0.00006);
const cam = new THREE.PerspectiveCamera(55, W / H, 0.1, 40000);
const sun = new THREE.DirectionalLight('#ffe9c8', 3.6); sun.position.set(...SUN).multiplyScalar(4000); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.camera.near = 1; sun.shadow.camera.far = 12000; sun.shadow.bias = -0.0002; sun.shadow.normalBias = 0.08;
if (q.get('shadow') !== '0') { const csm = new CSMShadowNode(sun, { cascades: 4, maxFar: view === 'land' ? 6000 : 2500, mode: 'practical', lightMargin: 400 }); csm.fade = true; sun.shadow.shadowNode = csm; }
scene.add(sun, new THREE.HemisphereLight('#bcd2e8', '#8a7a62', 1.5));
const rome = await loadRome(); const t1 = performance.now();
const geo = (m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.at, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.no, 3)); g.setAttribute('stuffed', new THREE.BufferAttribute(m.co, 4)); g.setIndex(new THREE.BufferAttribute(m.ix, 1)); return g; };
const stuff = (side) => { const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.92, side }); m.colorNode = vec4(attribute('stuffed', 'vec4').xyz, 1); return m; };
const solid = stuff(THREE.FrontSide), leafy = stuff(THREE.DoubleSide), earth = stuff(THREE.FrontSide);
for (const g of rome.grounds) { const o = new THREE.Mesh(geo(g), earth); o.receiveShadow = true; o.frustumCulled = false; scene.add(o); }
// one mesh for each model, with all its copies
const by = models.map(() => []); for (let i = 0; i < rome.count; i++) by[rome.things[i * STEP + 7]].push(i);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), K = new THREE.Color();
let faces = 0;
const limit = +(q.get('limit') ?? 1e9);
by.forEach((list, m) => {
  if (!list.length) return; const model = models[m](1), g = geo(model), n = Math.min(limit, list.length), o = new THREE.InstancedMesh(g, isTree(m) ? leafy : solid, n);
  list.slice(0, n).forEach((i, k) => { const a = rome.things.subarray(i * STEP, i * STEP + STEP); M.compose(P.set(a[0], a[1], a[2]), Q.setFromAxisAngle(Y, a[3] + Math.PI / 2), S.set(a[4], a[5], a[6])); o.setMatrixAt(k, M); const v = 0.86 + 0.28 * a[10]; o.setColorAt(k, K.setRGB(v, v * (0.97 + 0.06 * ((a[10] * 7) % 1)), v * (0.94 + 0.12 * ((a[10] * 13) % 1)))); });
  o.castShadow = o.receiveShadow = true; o.frustumCulled = false; scene.add(o); faces += (n * model.ix.length) / 3;
});
const t2 = performance.now();
const place = (t) => { const e = eye(view, t, rome.height); cam.fov = e.fov; cam.near = e.near; cam.far = e.far; cam.position.set(...e.at); cam.lookAt(...e.to); cam.updateProjectionMatrix(); };
place(0); await renderer.compileAsync(scene, cam); const t3 = performance.now();
renderer.render(scene, cam); await renderer.backend.device?.queue.onSubmittedWorkDone(); const t4 = performance.now();
console.log('ready', { load: t1 - t0, make: t2 - t1, compile: t3 - t2, first: t4 - t3 });
globalThis.told = { how, view, things: rome.count, faces, load: Math.round(t1 - t0), make: Math.round(t2 - t1), compile: Math.round(t3 - t2), first: Math.round(t4 - t3) };
const timer = new THREE.GPUTimer(renderer); let told; globalThis.told.timer = String(renderer.hasFeature('timestamp-query'));
if (q.get('measure')) Object.assign(globalThis.told, await measure((t) => { place(t); timer.begin(); renderer.render(scene, cam); told = timer.end(); }, { gpu: async () => (await told)?.delta }));
Object.assign(globalThis.told, { calls: renderer.info.render.drawCalls, drawn: renderer.info.render.triangles, memory: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e6), gpuMemory: renderer.info.memory });
if (q.get('pic') !== '0') { for (let i = 0; i < +(q.get('warm') ?? 3); i++) { renderer.render(scene, cam); await renderer.backend.device?.queue.onSubmittedWorkDone(); } globalThis.picture = await shoot(renderer, () => renderer.render(scene, cam), W, H); }
globalThis.done = true;
