// The block universe, open: one state (the event the view is at), and everything else follows from it.
import * as THREE from 'three/webgpu';
import { uniform, uniformArray } from 'three/tsl';
import { Ahead } from './ahead.js';
import { Chip } from './chip.js';
import { Earth, SLOTS } from './earth.js';
import { above, axes, direction, dot, EARTH, metres, smooth, turned, way } from './event.js';
import { light } from './light.js';
import { Pace } from './pace.js';
import { things } from './things.js';
import { town } from './town.js';

const FOV = 38, rad = Math.PI / 180, mixed = (a, b, t) => a + (b - a) * t;
export async function universe({ canvas, size, dpr = 1, folder = './world/', places = ['new-york', 'rome'], room = {}, shadows = true, draw = true }) {
  folder = new URL(folder, location.href).href; // the loading threads have an address of their own
  const u = { when: uniform(1890), span: uniform(0), now: uniform(0), eye: uniform(new THREE.Vector4()), reach: uniform(7000), sun: uniform(new THREE.Vector3(-0.72, 0.5, 0.5).normalize()), planes: uniformArray([...Array(4)].map(() => new THREE.Vector4()), 'vec4'), ahead: uniform(new THREE.Vector3(0, 0, -1)), ranges: uniformArray([...Array(4)].map(() => new THREE.Vector4(-1e9, 1e9)), 'vec4') };
  const L = await light({ canvas, size, dpr, u, shadows }), chip = new Chip(L.renderer, room), ahead = new Ahead(chip, folder), earth = new Earth(chip, ahead, folder, u), pace = new Pace(), P = []; let [W, H] = size;
  globalThis.stage = 'chip'; ahead.clock = () => u.now.value;
  const self = { u, chip, ahead, earth, pace, light: L, places: P, event: { when: 1890, lon: -74.006, lat: 40.7128, scale: 3000, turn: 20, rise: 18 }, clock: 0, told: {} };
  const pump = setInterval(() => chip.send(), 4); // until the first picture nothing else sends
  await Promise.all([earth.open(), ...places.map(async (name) => { const p = await (await fetch(`${folder}${name}/place.json`)).json(); P.push(p); })]);
  clearInterval(pump); globalThis.stage = 'earth'; P.sort((a, b) => places.indexOf(a.name) - places.indexOf(b.name)); for (const p of P) earth.add(p);
  await Promise.all(P.map(async (p) => { await ahead.open(p, p.slot); pace.add(p, (await ahead.ask('raw', { url: `${folder}${p.name}/${p.changes.file}` })).raw); }));
  globalThis.stage = 'places'; const some = things(chip, u, earth.k), real = town(chip, u, earth.k); L.scene.add(earth.mesh, ...some.meshes, ...real.meshes); self.some = some; self.real = real;
  /** The camera at an event: the axes on the ground there, where the eye is, and where that is in the world. */
  const stand = (e, exact = true) => {
    const [E0, U, S0] = axes(e.lon, e.lat); let near = null; for (const p of P) { const m = metres(p, e); if (!near || m < near.m) near = { p, m }; }
    let a = 0; if (near && near.m < 1.2e6) a = Math.atan2(dot(near.p.A[0], S0), dot(near.p.A[0], E0)) * smooth(1.2e6, 4e5, near.m);
    const X = E0.map((v, i) => v * Math.cos(a) + S0[i] * Math.sin(a)), Z = E0.map((v, i) => -v * Math.sin(a) + S0[i] * Math.cos(a)), k = above(e.scale), rise = mixed(e.rise, 90, k) * rad, turn = turned(e);
    const far = e.scale / 2 / Math.tan((FOV * rad) / 2), flat = [Math.cos(turn) * -Math.sin(a) + Math.sin(turn) * Math.cos(a), Math.cos(turn) * -Math.cos(a) - Math.sin(turn) * Math.sin(a)], ground = exact ? Math.max(0, earth.height(e.lon, e.lat)) : 0, aim = [0, ground + Math.min(e.scale * 0.05, 110) * (1 - k), 0];
    const eye = [aim[0] - flat[0] * Math.cos(rise) * far, aim[1] + Math.sin(rise) * far, aim[2] - flat[1] * Math.cos(rise) * far], at = U.map((v, i) => v * EARTH + X[i] * eye[0] + v * eye[1] + Z[i] * eye[2]); let low = 0;
    if (exact) { const r = Math.hypot(...at), d = at.map((v) => v / r), g = Math.max(0, earth.height((Math.atan2(d[1], d[0]) / rad), Math.asin(d[2]) / rad)); low = r - EARTH - g; if (low < 1.7) { eye[1] += 1.7 - low; for (let i = 0; i < 3; i++) at[i] += U[i] * (1.7 - low); low = 1.7; } }
    return { X, U, Z, near, eye, aim, at, far, low, flat, rise, ground };
  };
  /** The way the eye looks at a stand, and what is right and up in the picture. */
  const facing = (s) => { const v = s.aim.map((a, i) => a - s.eye[i]), l = Math.hypot(...v), f = v.map((x) => x / l), flat = [s.flat[0], 0, s.flat[1]], u0 = [flat[0] * -f[1], Math.hypot(f[0], f[2]), flat[2] * -f[1]], n = Math.hypot(...u0), q = u0.map((x) => x / n), r = [f[1] * q[2] - f[2] * q[1], f[2] * q[0] - f[0] * q[2], f[0] * q[1] - f[1] * q[0]], m = Math.hypot(...r), right = r.map((x) => x / m); return { f, right, up: [right[1] * f[2] - right[2] * f[1], right[2] * f[0] - right[0] * f[2], right[0] * f[1] - right[1] * f[0]] }; };
  /** The spot on the ground under a point of the picture, given in pixels from its top left corner. Null where there is only sky. */
  const T = Math.tan((FOV * rad) / 2);
  self.ray = (px, py, e = self.event) => { const s = stand(e), { f, right, up } = facing(s), a = ((2 * px) / W - 1) * T * (W / H), b = (1 - (2 * py) / H) * T, d = f.map((v, i) => v + right[i] * a + up[i] * b), l = Math.hypot(...d), k = d.map((v) => v / l); return { s, dir: s.X.map((v, i) => v * k[0] + s.U[i] * k[1] + s.Z[i] * k[2]) }; };
  self.under = (px, py, e = self.event) => {
    const { s, dir } = self.ray(px, py, e), b = dot(dir, s.at), rr = dot(s.at, s.at); let h = s.ground, hit = null;
    for (let i = 0; i < 5; i++) { const c = rr - (EARTH + h) ** 2, D = b * b - c; if (D < 0 || c < 0) return hit; const t = -b - Math.sqrt(D); if (t < 0) return hit; const p = s.at.map((v, j) => v + dir[j] * t), r = Math.hypot(...p); hit = { lon: Math.atan2(p[1], p[0]) / rad, lat: Math.asin(p[2] / r) / rad, far: t }; h = Math.max(0, earth.height(hit.lon, hit.lat)); hit.height = h; }
    return hit;
  };
  /** Where in the picture the ground is so far away that taking hold of it would tear the world along: how far down that is, and where the sky begins. */
  self.brink = (e = self.event) => { const s = stand(e), { f } = facing(s), down = Math.asin(-f[1]), y = (a) => (H / 2) * (1 + Math.tan(Math.max(-1.4, Math.min(1.4, a - down))) / T), dip = Math.acos(EARTH / (EARTH + Math.max(0, s.low))); return { most: y(Math.max(dip * 1.12 + 0.002, Math.asin(Math.min(1, s.low / (3 * s.far))))), sky: y(dip) }; };
  /** The closest one can go at a spot: where nothing was built yet there is nothing to see from close by. In metres of scale. */
  self.least = (e) => { let l = 3e6; for (const p of P) { const d = direction(e.lon, e.lat); if (dot(d, p.o) < 0.5) continue; const x = dot(p.A[0], d) * EARTH, z = dot(p.A[2], d) * EARTH, b = p.fine, out = Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3])); l = Math.min(l, 12 + out * 0.9); } return l; };
  const focal = () => H / 2 / Math.tan((FOV * rad) / 2), M4 = new THREE.Matrix4();
  const look = (e, s, counts = 1, margin = 0) => ({ when: e.when, margin, counts, focal: focal(), in: P.map((p) => [dot(p.A[0], s.at), dot(p.A[1], s.at) - EARTH, dot(p.A[2], s.at)]) });
  /** Puts the camera and all that the shaders have to know at the present event. */
  self.place = () => {
    const e = self.event, s = (self.at = stand(e)), cam = L.cam; cam.fov = FOV; cam.aspect = W / H; cam.position.set(...s.eye);
    const look3 = facing(s), v3 = (a) => new THREE.Vector3(...a);
    cam.matrixAutoUpdate = false; cam.matrix.makeBasis(v3(look3.right), v3(look3.up), v3(look3.f).negate()).setPosition(cam.position); cam.quaternion.setFromRotationMatrix(cam.matrix); cam.near = Math.max(0.2, Math.min(s.low * 0.2, s.far * 0.05)); cam.far = 1e8; cam.updateProjectionMatrix(); cam.matrixWorld.copy(cam.matrix); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); cam.updateMatrixWorld(true);
    M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const m = M4.elements, row = (i) => [m[i], m[4 + i], m[8 + i], m[12 + i]], w = row(3); [[0, 1], [0, -1], [1, 1], [1, -1]].forEach(([i, q], k) => { const r = row(i), p = w.map((v, j) => v + q * r[j]), l = Math.hypot(p[0], p[1], p[2]); u.planes.array[k].set(...p.map((v) => v / l)); });
    u.ahead.value.set(...look3.f); u.eye.value.set(...s.eye, focal()); u.when.value = e.when; u.reach.value = Math.min(16000, Math.max(500, s.far * 2.6)); const K = earth.k; K.globe.value.set(s.X[0], s.U[0], s.Z[0], s.X[1], s.U[1], s.Z[1], s.X[2], s.U[2], s.Z[2]);
    for (const p of P) { const B = [s.X, s.U, s.Z], r = (i, j) => dot(B[i], p.A[j]), d = p.o.map((v, i) => (v - s.U[i]) * EARTH), t = B.map((b) => dot(b, d)), o = K.out.array[p.slot]; o.set(r(0, 0), r(0, 1), r(0, 2), t[0], r(1, 0), r(1, 1), r(1, 2), t[1], r(2, 0), r(2, 1), r(2, 2), t[2], 0, 0, 0, 1); const back = [0, 1, 2].map((j) => -(r(0, j) * t[0] + r(1, j) * t[1] + r(2, j) * t[2])); K.into.array[p.slot].set(r(0, 0), r(1, 0), r(2, 0), back[0], r(0, 1), r(1, 1), r(2, 1), back[1], r(0, 2), r(1, 2), r(2, 2), back[2], 0, 0, 0, 1); }
    K.clouds.value = smooth(11.5, 14.2, Math.log(Math.max(1, s.low))) * 0.95; const n = s.near && s.near.m < 4e5 ? s.near.p : null; earth.lay(e.scale, n ? [dot(n.A[0], s.U) * EARTH, dot(n.A[2], s.U) * EARTH] : null); L.follow(e.scale, u.reach.value); L.ranges().forEach(([a, b], i) => u.ranges.array[i].set(a, b, 0, 0)); return s;
  };
  /** Looks ahead, sends over what has come, and says which pages are worth a look. `next` are the events that come next. */
  self.prepare = (dt, next = []) => {
    const s = self.at, eyes = [look(self.event, s, 1, Math.max(0.5, u.span.value)), ...next.map(([e, counts, margin]) => look(e, stand(e, false), counts, margin ?? 3))]; const late = ahead.look(eyes);
    earth.look(P.map((p) => Math.max(...[[self.event, 1], ...next].map(([e, c]) => { const d = Math.max(0, metres(p, e) - (p.wide[2] - p.wide[0]) / 2), r = d / Math.max(e.scale, 15000), size = 80000 / e.scale; return d > 6e6 ? 0 : (Math.min(1, size * 0.6) * c) / (1 + (r / 2.5) ** 2); }))));
    earth.step(dt); const sent = chip.send(), count = { things: 0, buildings: 0 };
    for (const kind of ['things', 'buildings']) { const list = chip.active[kind].array; let n = 0; for (const p of ahead.held[kind].values()) if (p.state === 'here' && p.now > 0) list[n++] = p.page; if (n) chip.write(chip.active[kind], 0, list.subarray(0, n)); count[kind] = n; }
    const here = ahead.sorts(); if (here.key !== self.sorts) { self.sorts = here.key; some.sorts(here.set); } some.pages(count.things); real.pages(count.buildings); self.told = { late, missing: ahead.missing, sent, ...count, under: ahead.under, waiting: chip.waiting.length }; return self.told;
  };
  self.draw = () => { L.renderer.compute([...some.passes, ...real.passes]); L.render(); };
  self.resize = (w, h, dpr) => { [W, H] = [w, h]; L.size(w, h, dpr); };
  self.stand = stand; self.way = way; return self;
}
