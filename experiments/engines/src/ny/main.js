// New York in the block universe: one state, and a picture of it.
import * as THREE from 'three/webgpu';
import { uniform, uniformArray } from 'three/tsl';
import { crowd, open } from './crowd.js';
import { ground } from './ground.js';
import { light } from './light.js';
import { town } from './town.js';
const q = new URLSearchParams(location.search), num = (k, d) => (q.has(k) ? +q.get(k) : d), W = num('w', innerWidth), H = num('h', innerHeight), canvas = document.querySelector('canvas');
const u = { when: uniform(num('t', 2026)), span: uniform(0), now: uniform(0), eye: uniform(new THREE.Vector4()), reach: uniform(num('reach', 7000)), sun: uniform(new THREE.Vector3(-0.72, 0.46, 0.52).normalize()), haze: uniform(num('haze', 0.00002)), planes: uniformArray([...Array(4)].map(() => new THREE.Vector4()), 'vec4') };
const t0 = performance.now(), L = await light({ canvas, size: [W, H], dpr: num('dpr', 1), shadows: q.get('shadow') !== '0', u, reach: u.reach.value, occlusion: q.get('ao') !== '0' }), { renderer, scene, cam } = L;
const get = async (f, As) => new As(await (await fetch('./ny/' + f)).arrayBuffer());
const [land, houses, walls, roofs, list] = await Promise.all([ground(u), get('houses.bin', Float32Array), get('walls.bin', Uint32Array), get('roofs.bin', Uint32Array), fetch('./ny/things.bin').then((r) => r.arrayBuffer())]);
const city = town({ houses, walls, roofs }, u), rest = crowd(open(list, land.height), u); scene.add(...land.meshes, ...city.meshes, ...rest.meshes); const t1 = performance.now();
/** The state of the view: which spot is looked at, from how far, from which side and how steeply. */
const view = { x: num('x', 300), z: num('z', -600), far: num('far', 5200), turn: num('turn', 205), rise: num('rise', 16), fov: num('fov', 38), up: num('up', 60) };
const M = new THREE.Matrix4();
function place() {
  const a = (view.turn * Math.PI) / 180, b = (view.rise * Math.PI) / 180, y = Math.max(0, land.height(view.x, view.z)) + view.up; cam.fov = view.fov; cam.aspect = W / H;
  const e = [view.x + Math.sin(a) * Math.cos(b) * view.far, y + Math.sin(b) * view.far, view.z - Math.cos(a) * Math.cos(b) * view.far]; e[1] = Math.max(e[1], land.height(e[0], e[2]) + 1.7);
  cam.position.set(...e); cam.near = Math.max(0.2, view.far * 0.004); cam.far = 600000; cam.lookAt(view.x, y, view.z); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const m = M.elements, row = (i) => [m[i], m[4 + i], m[8 + i], m[12 + i]], w = row(3);
  [[0, 1], [0, -1], [1, 1], [1, -1]].forEach(([i, s], k) => { const r = row(i), p = w.map((v, j) => v + s * r[j]), l = Math.hypot(p[0], p[1], p[2]); u.planes.array[k].set(...p.map((v) => v / l)); });
  u.eye.value.set(...e, H / 2 / Math.tan((view.fov * Math.PI) / 360));
}
const draw = () => { place(); renderer.compute([...city.passes, ...rest.passes]); L.render(); };
draw(); const wait = () => renderer.backend.device.queue.onSubmittedWorkDone(); await wait(); const t2 = performance.now();
globalThis.told = { load: Math.round(t1 - t0), first: Math.round(t2 - t1), houses: city.count, walls: city.walls, roofs: city.roofs, things: rest.count };
if (q.get('counts')) { const b = new Uint32Array(await renderer.getArrayBufferAsync(city.draws)); globalThis.told.drawn = [1, 6, 11, 16].map((i) => b[i]); }
if (q.get('pic') !== '0') { for (let i = 0; i < num('warm', 1); i++) { draw(); if (i === num('warm', 1) - 1) globalThis.picture = canvas.toDataURL('image/png'); await wait(); } globalThis.told.whole = Math.round(performance.now() - t2); }
globalThis.done = true;
