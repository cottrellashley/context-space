// Looks at the models one by one.
import * as THREE from 'three/webgpu';
import { attribute, uniform, vec4, mix, float } from 'three/tsl';
import { SORTS } from './models.js';
import { shoot } from './shoot.js';
const q = new URLSearchParams(location.search), W = +(q.get('w') ?? 1500), H = +(q.get('h') ?? 800);
const canvas = document.querySelector('canvas');
const renderer = new THREE.WebGPURenderer({ canvas, antialias: true });
renderer.setSize(W, H); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
await renderer.init();
const scene = new THREE.Scene(); scene.background = new THREE.Color('#b9cbd8');
const sun = new THREE.DirectionalLight('#ffe9c8', 3.6); sun.position.set(-60, 75, 70); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 60, bottom: -60, near: 1, far: 300 }); scene.add(sun, new THREE.HemisphereLight('#bcd2e8', '#8a7a62', 1.5));
const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: '#b5a383', roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.9, side: THREE.DoubleSide }); const co = attribute('stuffed', 'vec4'); mat.colorNode = vec4(co.xyz, 1);
const d = +(q.get('d') ?? 1); let x = 0; const list = (q.get('m') ?? 'insula,domus,temple').split(',');
const placed = [];
for (const name of list) { const [k, i] = name.split('.'); const m = SORTS[k][+(i ?? 0)](d);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.at, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.no, 3)); g.setAttribute('stuffed', new THREE.BufferAttribute(m.co, 4)); g.setIndex(new THREE.BufferAttribute(m.ix, 1));
  const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; x += m.wide / 2; o.position.x = x; x += m.wide / 2 + 4; o.rotation.y = +(q.get('turn') ?? -0.45); scene.add(o); placed.push(o); }
const cam = new THREE.PerspectiveCamera(+(q.get('fov') ?? 32), W / H, 0.1, 2000); const mid = (x - 4) / 2; for (const o of placed) o.position.x -= mid;
const far = +(q.get('far') ?? x * 1.1 + 18), up = +(q.get('up') ?? far * 0.35); cam.position.set(+(q.get('x') ?? 0), up, far); cam.lookAt(+(q.get('x') ?? 0), +(q.get('ty') ?? 6), 0);
console.log('webgpu', renderer.backend.isWebGPUBackend === true); renderer.backend.device?.addEventListener('uncapturederror', (e) => console.log('GPU', e.error.message.slice(0, 500)));
await renderer.compileAsync(scene, cam); renderer.render(scene, cam);
globalThis.picture = await shoot(renderer, () => renderer.render(scene, cam), W, H); globalThis.told = { calls: renderer.info.render.drawCalls, faces: renderer.info.render.triangles }; globalThis.done = true;
