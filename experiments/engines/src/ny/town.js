// Every building of the block at once. Each is a record with the years it stood, and its walls and roofs are small records that name
// it. For each picture the chip goes through all of them, keeps what stands at the date and can be seen, and draws just that.
import * as THREE from 'three/webgpu';
import { atomicAdd, atomicStore, attribute, bitAnd, bool, cameraPosition, cross, float, Fn, If, instanceIndex, int, normalize, positionWorld, Return, select, shiftRight, smoothstep, storage, transformNormalToView, uint, unpackSnorm2x16, varying, varyingProperty, vec2, vec3, vec4, fwidth } from 'three/tsl';
import { building, wallColour } from './dress.js';

const HOUSE = 3; // rows of four numbers to a building
export function town({ houses, walls, roofs }, u) {
  const count = houses.length / 12, W = walls.length / 4, F = roofs.length / 4, both = W + F;
  const H = storage(new THREE.StorageBufferAttribute(houses, 4), 'vec4', count * HOUSE).toReadOnly();
  const wallS = storage(new THREE.StorageBufferAttribute(walls, 4), 'uvec4', W).toReadOnly(), roofS = storage(new THREE.StorageBufferAttribute(roofs, 4), 'uvec4', F).toReadOnly();
  // four lists: walls and roofs for the eye, walls and roofs for the sun
  const seenA = new THREE.StorageBufferAttribute(new Uint32Array(both * 2), 1), seenW = storage(seenA, 'uint', both * 2), seen = storage(seenA, 'uint', both * 2).toReadOnly();
  const starts = [0, W, both, both + W], args = new Uint32Array(5 * 5);
  [6, 3, 6, 3, 6].forEach((n, i) => args.set([n, 0, 0, 0, starts[i] ?? 0], i * 5));
  const drawsA = new THREE.IndirectStorageBufferAttribute(args, 5), draws = storage(drawsA, 'uint', args.length).toAtomic();
  const metres = 0.02 * 32767, xy = (n) => unpackSnorm2x16(n).mul(metres);
  const part = (id) => ({ a: H.element(id.mul(HOUSE)), b: H.element(id.mul(HOUSE).add(1)), c: H.element(id.mul(HOUSE).add(2)) });
  /** How far a building is done at the date: 0 is nothing, 1 is all. When time runs fast it takes longer to come, so that nobody sees it jump. */
  const done = (b, c) => { const rise = c.z.max(u.span), fall = u.span.mul(0.5).max(0.4); return u.when.sub(b.y).div(rise).add(1).clamp(0, 1).mul(b.z.sub(u.when).div(fall).clamp(0, 1)); };
  const visible = (p, r) => { let v = bool(true); for (let i = 0; i < 4; i++) v = v.and(u.planes.element(i).dot(vec4(p, 1)).greaterThan(r.negate())); return v; };
  const wipe = Fn(() => { atomicStore(draws.element(instanceIndex.mul(5).add(1)), uint(0)); })().compute(5);
  const note = (list, value) => { const n = atomicAdd(draws.element(uint(list * 5 + 1)), uint(1)).toVar(); seenW.element(n.add(starts[list])).assign(value); };
  const cullWalls = Fn(() => {
    const w = wallS.element(instanceIndex).toVar(), id = bitAnd(w.w, 0xffff).toVar(), { a, b, c } = part(id);
    const A = a.toVar(), B = b.toVar(), D = done(B, c).toVar(); If(D.lessThanEqual(0), () => { Return(); });
    const far = A.xyz.add(vec3(0, B.x.mul(0.5), 0)).distance(u.eye.xyz).toVar(), px = u.eye.w.div(far.max(1)).toVar();
    If(A.w.max(B.x).mul(px).lessThan(1), () => { Return(); });
    const p = xy(w.x).toVar(), q = xy(w.y).toVar(), h = xy(w.z).toVar(), mid = vec3(p.x.add(q.x).mul(0.5), h.x.add(h.y).mul(0.5), p.y.add(q.y).mul(0.5)).add(A.xyz).toVar();
    const d = q.sub(p).toVar(), long = d.length().toVar(), out = vec3(d.y, 0, d.x.negate()).div(long.max(0.01)).toVar(), r = vec2(long, h.y.sub(h.x)).length().mul(0.5).add(0.7);
    const size = r.mul(u.eye.w).div(mid.distance(u.eye.xyz).max(0.5));
    If(out.dot(u.eye.xyz.sub(mid)).greaterThan(-0.7).and(size.greaterThan(0.6)).and(visible(mid, r)), () => { note(0, instanceIndex); });
    If(out.dot(u.sun).lessThan(0.02).and(far.lessThan(u.reach)).and(size.greaterThan(1)), () => { note(2, instanceIndex); }); // the sides in the shade cast it
  })().compute(W, [64]);
  const cullRoofs = Fn(() => {
    const w = roofS.element(instanceIndex).toVar(), id = bitAnd(w.w, 0xffff).toVar(), { a, b, c } = part(id);
    const A = a.toVar(), B = b.toVar(), D = done(B, c).toVar(); If(D.lessThan(0.7), () => { Return(); });
    const p = A.xyz.add(vec3(0, B.x, 0)).toVar(), far = p.distance(u.eye.xyz).toVar(), size = A.w.mul(u.eye.w).div(far.max(1));
    If(size.lessThan(1), () => { Return(); });
    If(visible(p, A.w.add(B.x)), () => { note(1, instanceIndex); });
    If(far.lessThan(u.reach), () => { note(3, instanceIndex); });
  })().compute(F, [64]);
  // ---- drawing them
  const meshes = [];
  const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 2, 0, 0]), 3)); tri.setIndex([0, 1, 2]);
  const wallAt = (material) => {
    const w = wallS.element(seen.element(instanceIndex)).toVar(), id = bitAnd(w.w, 0xffff), { a, b, c } = part(id), A = a.toVar(), B = b.toVar(), C = c.toVar();
    const p = xy(w.x).toVar(), q = xy(w.y).toVar(), h = xy(w.z).toVar(), k = attribute('position', 'vec3'), d = q.sub(p).toVar(), long = d.length().toVar(), s = p.add(d.mul(k.x)), done_ = done(B, C).toVar();
    const top = h.y.min(B.x.mul(done_.mul(1.4).min(1))).max(h.x), y = h.x.add(top.sub(h.x).mul(k.y));
    material.positionNode = A.xyz.add(vec3(s.x, y, s.y));
    return { long, y, h, d, k, B, C, done_, flags: shiftRight(w.w, uint(16)) };
  };
  const roofAt = (material) => {
    const w = roofS.element(seen.element(instanceIndex)).toVar(), id = bitAnd(w.w, 0xffff), { a, b, c } = part(id), A = a.toVar(), B = b.toVar(), k = attribute('position', 'vec3').x;
    const p = select(k.lessThan(0.5), xy(w.x), select(k.lessThan(1.5), xy(w.y), xy(w.z))), y = xy(w.w).y;
    material.positionNode = A.xyz.add(vec3(p.x, y.min(B.x.mul(done(B, c).mul(1.4).min(1))), p.y)); return { B, C: c, A, p };
  };
  { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), g = wallAt(m);
    const n = varying(vec3(g.d.y, 0, g.d.x.negate()).div(g.long.max(0.01))), at = varying(vec2(g.k.x.mul(g.long), g.y)), size = varying(vec2(g.long, g.h.y)), kind = varying(vec4(g.B.w, g.C.x, g.C.y, g.done_)), flags = varying(float(g.flags));
    const along = vec3(n.z.negate(), 0, n.x), look = cameraPosition.sub(positionWorld).normalize(), local = vec3(look.dot(along), look.y, look.dot(n));
    const c = wallColour(at, size, fwidth(at).max(1e-4), kind.x.add(0.5).floor(), kind.y, kind.z, local, flags.add(0.5).floor()).toVar();
    const there = building(at, vec2(size.x, kind.w.mul(0).add(size.y)), kind.x.add(0.5).floor(), kind.y, kind.w).toVar();
    m.colorNode = Fn(() => { there.lessThan(0).discard(); return vec4(select(there.lessThan(0.75), vec3(0.16, 0.05, 0.03), c.xyz), 1); })();
    m.roughnessNode = c.w; m.metalnessNode = select(kind.x.greaterThan(5.5).and(kind.x.lessThan(7.5)).and(c.w.lessThan(0.5)), float(0.35), float(0)); m.normalNode = transformNormalToView(n).normalize(); m.envMapIntensity = 1;
    const o = new THREE.Mesh(quad.clone(), m); o.geometry.setIndirect(drawsA, [0]); o.layers.set(0); o.receiveShadow = true; meshes.push(o); }
  { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.95 }), g = roofAt(m), seed = varying(g.C.y), p = varying(g.p), year = varying(g.B.y);
    const tone = seed.mul(17).fract(), c = select(tone.lessThan(0.45), vec3(0.09, 0.085, 0.08), select(tone.lessThan(0.8), vec3(0.2, 0.19, 0.175), vec3(0.42, 0.41, 0.39)));
    m.colorNode = vec4(select(year.lessThan(1845), vec3(0.17, 0.12, 0.09), c).mul(p.x.mul(0.7).sin().mul(p.y.mul(0.9).cos()).mul(0.06).add(1)), 1); m.normalNode = transformNormalToView(vec3(0, 1, 0)).normalize();
    const o = new THREE.Mesh(tri.clone(), m); o.geometry.setIndirect(drawsA, [20]); o.layers.set(0); o.receiveShadow = true; meshes.push(o); }
  // the same once more for the shadows, from their own lists
  { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); wallAt(m); const o = new THREE.Mesh(quad.clone(), m); o.geometry.setIndirect(drawsA, [40]); o.layers.set(1); o.castShadow = true; meshes.push(o); }
  { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); roofAt(m); const o = new THREE.Mesh(tri.clone(), m); o.geometry.setIndirect(drawsA, [60]); o.layers.set(1); o.castShadow = true; meshes.push(o); }
  for (const o of meshes) o.frustumCulled = false;
  return { meshes, passes: [wipe, cullWalls, cullRoofs], draws: drawsA, count, walls: W, roofs: F };
}
