// Real buildings, each with its own outline and steps: a building is a record, and its walls and roofs are small records that name it.
// They lie in pages as well, so only what is near the view is on the chip.
import * as THREE from 'three/webgpu';
import { atomicAdd, atomicStore, attribute, bool, cameraPosition, float, Fn, fwidth, If, instanceIndex, positionWorld, Return, select, smoothstep, storage, transformNormalToView, uint, unpackSnorm2x16, varying, vec2, vec3, vec4 } from 'three/tsl';
import { building, wallColour } from '../ny/dress.js';
import { HOUSES, PAGE } from './chip.js';

export function town(chip, u, K) {
  const room = chip.room.buildings, N = room * PAGE, metres = 0.02 * 32767, xy = (n) => unpackSnorm2x16(n).mul(metres);
  const H = storage(chip.houses, 'vec4', room * HOUSES * 3).toReadOnly(), wallS = storage(chip.walls, 'uvec4', N).toReadOnly(), roofS = storage(chip.roofs, 'uvec4', N).toReadOnly(), pages = storage(chip.pagesOf.buildings, 'vec4', room * 3).toReadOnly(), active = storage(chip.active.buildings, 'uint', room).toReadOnly();
  const seenA = new THREE.StorageBufferAttribute(new Uint32Array(N * 4), 1), seenW = storage(seenA, 'uint', N * 4), seen = storage(seenA, 'uint', N * 4).toReadOnly(), args = new Uint32Array(4 * 5); [6, 3, 6, 3].forEach((n, i) => args.set([n, 0, 0, 0, i * N], i * 5));
  const drawsA = new THREE.IndirectStorageBufferAttribute(args, 5), draws = storage(drawsA, 'uint', args.length).toAtomic();
  /** The building that a wall or a roof belongs to: where it stands, its years, and how far it is done. */
  const part = (i, w) => {
    const page = i.div(PAGE).toVar(), id = page.mul(HOUSES).add(w.bitAnd(0xffff)).mul(3).toVar(), a = H.element(id).toVar(), b = H.element(id.add(1)).toVar(), c = H.element(id.add(2)).toVar(), P = pages.element(page.mul(3).add(1)), slot = uint(pages.element(page.mul(3).add(2)).x), O = K.out.element(slot), foot = O.mul(vec4(a.xyz, 1)).xyz.toVar();
    const px = u.eye.w.div(foot.add(vec3(0, b.x.mul(0.5), 0)).distance(u.eye.xyz).max(1)).toVar(), rise = c.z.max(u.span), fall = u.span.mul(0.5).max(0.4), done = u.when.sub(b.y).div(rise).add(1).clamp(0, 1).mul(b.z.sub(u.when).div(fall).clamp(0, 1)).toVar(), show = smoothstep(0.9, 2.2, a.w.max(b.x).mul(px)).mul(smoothstep(0, 0.7, u.now.sub(P.w))).toVar();
    return { a, b, c, foot, px, done, show, top: b.x.mul(done.mul(1.4).min(1)).mul(show).toVar(), way: (q) => O.mul(vec4(q, 0)).xyz };
  };
  const visible = (p, r) => { let v = bool(true); for (let i = 0; i < 4; i++) v = v.and(u.planes.element(i).dot(vec4(p, 1)).greaterThan(r.negate())); return v; };
  const note = (list, value) => { const n = atomicAdd(draws.element(uint(list * 5 + 1)), uint(1)).toVar(); seenW.element(n.add(list * N)).assign(value); };
  const wipe = Fn(() => { atomicStore(draws.element(instanceIndex.mul(5).add(1)), uint(0)); })().compute(4);
  const each = () => active.element(instanceIndex.div(PAGE)).mul(PAGE).add(instanceIndex.mod(PAGE)).toVar(), beyond = (i, k) => i.mod(PAGE).greaterThanEqual(uint(k(pages.element(i.div(PAGE).mul(3).add(2)))));
  const cullWalls = Fn(() => {
    const i = each(); If(beyond(i, (c) => c.z), () => { Return(); });
    const w = wallS.element(i).toVar(), g = part(i, w.w); If(g.done.lessThanEqual(0).or(g.a.w.max(g.b.x).mul(g.px).lessThan(0.9)), () => { Return(); });
    const p = xy(w.x).toVar(), q = xy(w.y).toVar(), h = xy(w.z).toVar(), mid = g.foot.add(g.way(vec3(p.x.add(q.x).mul(0.5), h.x.add(h.y).mul(0.5), p.y.add(q.y).mul(0.5)))).toVar(), d = q.sub(p).toVar(), long = d.length().toVar(), out = g.way(vec3(d.y, 0, d.x.negate()).div(long.max(0.01))).toVar(), r = vec2(long, h.y.sub(h.x)).length().mul(0.5).add(0.7), far = mid.distance(u.eye.xyz).max(0.5).toVar(), size = r.mul(u.eye.w).div(far);
    If(out.dot(u.eye.xyz.sub(mid)).greaterThan(-0.7).and(size.greaterThan(0.45)).and(visible(mid, r)), () => { note(0, i); });
    If(out.dot(u.sun).lessThan(0.02).and(far.lessThan(u.reach)).and(size.greaterThan(1)), () => { note(2, i); });
  })().compute([1, 1, 1], [64]);
  const cullRoofs = Fn(() => {
    const i = each(); If(beyond(i, (c) => c.w), () => { Return(); });
    const g = part(i, roofS.element(i).w), p = g.foot.add(vec3(0, g.top, 0)).toVar(), size = g.a.w.mul(g.px); If(g.done.lessThan(0.7).or(size.lessThan(0.9)), () => { Return(); });
    If(visible(p, g.a.w.add(g.b.x)), () => { note(1, i); }); If(p.distance(u.eye.xyz).lessThan(u.reach), () => { note(3, i); });
  })().compute([1, 1, 1], [64]);
  const quad = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; }, tri = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 2, 0, 0]), 3)); g.setIndex([0, 1, 2]); return g; };
  const wallAt = (m) => { const i = seen.element(instanceIndex).toVar(), w = wallS.element(i).toVar(), g = part(i, w.w), p = xy(w.x).toVar(), h = xy(w.z).toVar(), k = attribute('position', 'vec3'), d = xy(w.y).sub(p).toVar(), long = d.length().toVar(), s = p.add(d.mul(k.x)), top = h.y.min(g.top).max(h.x), y = h.x.add(top.sub(h.x).mul(k.y)); m.positionNode = g.foot.add(g.way(vec3(s.x, y, s.y))); return { ...g, long, y, h, d, k, flags: w.w.shiftRight(16) }; };
  const roofAt = (m) => { const i = seen.element(instanceIndex).toVar(), w = roofS.element(i).toVar(), g = part(i, w.w), k = attribute('position', 'vec3').x, p = select(k.lessThan(0.5), xy(w.x), select(k.lessThan(1.5), xy(w.y), xy(w.z))), y = xy(w.w).y; m.positionNode = g.foot.add(g.way(vec3(p.x, y.min(g.top), p.y))); return { ...g, p }; };
  const meshes = [], show = (geo, m, offset, sun) => { geo.setIndirect(drawsA, [offset]); const o = new THREE.Mesh(geo, m); o.frustumCulled = false; if (sun) { o.layers.set(1); o.castShadow = true; } else o.receiveShadow = true; meshes.push(o); };
  { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), g = wallAt(m), n = varying(g.way(vec3(g.d.y, 0, g.d.x.negate()).div(g.long.max(0.01)))), at = varying(vec2(g.k.x.mul(g.long), g.y)), size = varying(vec2(g.long, g.h.y)), kind = varying(vec4(g.b.w, g.c.x, g.c.y, g.done)), flags = varying(float(g.flags));
    const along = vec3(n.z.negate(), 0, n.x), look = cameraPosition.sub(positionWorld).normalize(), local = vec3(look.dot(along), look.y, look.dot(n)), sort = kind.x.add(0.5).floor(), c = wallColour(at, size, fwidth(at).max(1e-4), sort, kind.y, kind.z, local, flags.add(0.5).floor()).toVar(), there = building(at, size, sort, kind.y, kind.w).toVar();
    m.colorNode = Fn(() => { there.lessThan(0).discard(); return vec4(select(there.lessThan(0.75), vec3(0.16, 0.05, 0.03), c.xyz), 1); })(); m.roughnessNode = c.w; m.metalnessNode = select(kind.x.greaterThan(5.5).and(kind.x.lessThan(7.5)).and(c.w.lessThan(0.5)), float(0.35), float(0)); m.normalNode = transformNormalToView(n).normalize(); show(quad(), m, 0); }
  { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.95 }), g = roofAt(m), seed = varying(g.c.y), p = varying(g.p), year = varying(g.b.y), tone = seed.mul(17).fract(), c = select(tone.lessThan(0.45), vec3(0.09, 0.085, 0.08), select(tone.lessThan(0.8), vec3(0.2, 0.19, 0.175), vec3(0.42, 0.41, 0.39)));
    m.colorNode = vec4(select(year.lessThan(1845), vec3(0.17, 0.12, 0.09), c).mul(p.x.mul(0.7).sin().mul(p.y.mul(0.9).cos()).mul(0.06).add(1)), 1); m.normalNode = transformNormalToView(varying(g.way(vec3(0, 1, 0)))).normalize(); show(tri(), m, 20); }
  { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); wallAt(m); show(quad(), m, 40, true); }
  { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); roofAt(m); show(tri(), m, 60, true); }
  return { meshes, passes: [wipe, cullWalls, cullRoofs], pages(n) { cullWalls.dispatchSize = cullRoofs.dispatchSize = [(n * PAGE) / 64, 1, 1]; }, draws: drawsA };
}
