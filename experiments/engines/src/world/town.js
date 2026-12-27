// Real buildings, each with its own outline and steps: a building is a record, and its walls and roofs are small records that name it.
// They lie in pages as well, so only what is near the view is on the chip.
import * as THREE from 'three/webgpu';
import { atomicAdd, atomicStore, atomicSub, bool, cameraPosition, float, Fn, fwidth, If, instanceIndex, max, positionWorld, Return, select, smoothstep, storage, transformNormalToView, uint, unpackSnorm2x16, varying, vec2, vec3, vec4, vertexIndex } from 'three/tsl';
import { building, wallColour } from '../ny/dress.js';
import { HOUSES, PAGE } from './chip.js';
import { RANGES, ranges } from './shade.js';
import { flat } from './things.js';

export function town(chip, u, K) {
  const room = chip.room.buildings, N = room * PAGE, metres = 0.02 * 32767, xy = (n) => unpackSnorm2x16(n).mul(metres);
  const H = storage(chip.houses, 'vec4', room * HOUSES * 3).toReadOnly(), wallS = storage(chip.walls, 'uvec4', N).toReadOnly(), roofS = storage(chip.roofs, 'uvec4', N).toReadOnly(), pages = storage(chip.pagesOf.buildings, 'vec4', room * 3).toReadOnly(), active = storage(chip.active.buildings, 'uint', room).toReadOnly();
  // ten lists of what to draw: walls and roofs for the picture, then for each range of the shadows. Close by there is never as much
  const sizes = [N, N, N / 4, N / 4, N / 2, N, N / 4, N / 4, N / 2, N], starts = sizes.map((_, i) => sizes.slice(0, i).reduce((p, q) => p + q, 0)), total = starts[9] + sizes[9], corners = [6, 3, 6, 6, 6, 6, 3, 3, 3, 3];
  const seenA = new THREE.StorageBufferAttribute(new Uint32Array(total), 1), seenW = storage(seenA, 'uint', total), seen = storage(seenA, 'uint', total).toReadOnly(), args = new Uint32Array(sizes.length * 4); sizes.forEach((_, i) => args.set([0, 1, 0, 0], i * 4));
  const drawsA = new THREE.IndirectStorageBufferAttribute(args, 4), draws = storage(drawsA, 'uint', args.length).toAtomic();
  /** The building that a wall or a roof belongs to: where it stands, its years, and how far it is done. */
  const part = (i, w) => {
    const page = i.div(PAGE).toVar(), id = page.mul(HOUSES).add(w.bitAnd(0xffff)).mul(3).toVar(), a = H.element(id).toVar(), b = H.element(id.add(1)).toVar(), c = H.element(id.add(2)).toVar(), P = pages.element(page.mul(3).add(1)), slot = uint(pages.element(page.mul(3).add(2)).x), O = K.out.element(slot), foot = O.mul(vec4(a.xyz, 1)).xyz.toVar();
    const px = u.eye.w.div(foot.add(vec3(0, b.x.mul(0.5), 0)).distance(u.eye.xyz).max(1)).toVar(), rise = c.z.max(u.span), fall = u.span.mul(0.5).max(0.4), done = u.when.sub(b.y).div(rise).add(1).clamp(0, 1).mul(b.z.sub(u.when).div(fall).clamp(0, 1)).toVar(), show = smoothstep(0.9, 2.2, a.w.max(b.x).mul(px)).mul(smoothstep(0, 0.7, u.now.sub(P.w))).toVar();
    return { a, b, c, foot, px, done, show, top: b.x.mul(done.mul(1.4).min(1)).mul(show).toVar(), way: (q) => O.mul(vec4(q, 0)).xyz };
  };
  const visible = (p, r) => { let v = bool(true); for (let i = 0; i < 4; i++) v = v.and(u.planes.element(i).dot(vec4(p, 1)).greaterThan(r.negate())); return v; };
  const note = (list, value) => { const c = corners[list], d = draws.element(uint(list * 4)), n = atomicAdd(d, uint(c)).div(c).toVar(); If(n.lessThan(uint(sizes[list])), () => { seenW.element(n.add(starts[list])).assign(value); }).Else(() => { atomicSub(d, uint(c)); }); };
  const noteShade = (first, bits, value) => { for (let r = 0; r < RANGES; r++) If(bits.shiftRight(r).bitAnd(1).equal(1), () => { note(first + r, value); }); };
  const wipe = Fn(() => { atomicStore(draws.element(instanceIndex.mul(4)), uint(0)); })().compute(sizes.length);
  const each = () => active.element(instanceIndex.div(PAGE)).mul(PAGE).add(instanceIndex.mod(PAGE)).toVar(), beyond = (i, k) => i.mod(PAGE).greaterThanEqual(uint(k(pages.element(i.div(PAGE).mul(3).add(2)))));
  const cullWalls = Fn(() => {
    const i = each(); If(beyond(i, (c) => c.z), () => { Return(); });
    const w = wallS.element(i).toVar(), g = part(i, w.w); If(g.done.lessThanEqual(0).or(g.a.w.max(g.b.x).mul(g.px).lessThan(0.9)), () => { Return(); });
    const p = xy(w.x).toVar(), q = xy(w.y).toVar(), h = xy(w.z).toVar(), mid = g.foot.add(g.way(vec3(p.x.add(q.x).mul(0.5), h.x.add(h.y).mul(0.5), p.y.add(q.y).mul(0.5)))).toVar(), d = q.sub(p).toVar(), long = d.length().toVar(), out = g.way(vec3(d.y, 0, d.x.negate()).div(long.max(0.01))).toVar(), r = vec2(long, h.y.sub(h.x)).length().mul(0.5).add(0.7), far = mid.distance(u.eye.xyz).max(0.5).toVar(), size = r.mul(u.eye.w).div(far);
    If(out.dot(u.eye.xyz.sub(mid)).greaterThan(-0.7).and(size.greaterThan(0.45)).and(visible(mid, r)), () => { note(0, i); });
    If(out.dot(u.sun).lessThan(0.02).and(far.lessThan(u.reach)).and(size.greaterThan(1)), () => { noteShade(2, ranges(u, mid, r, h.y), i); });
  })().compute([1, 1, 1], [64]);
  const cullRoofs = Fn(() => {
    const i = each(); If(beyond(i, (c) => c.w), () => { Return(); });
    const g = part(i, roofS.element(i).w), p = g.foot.add(vec3(0, g.top, 0)).toVar(), size = g.a.w.mul(g.px); If(g.done.lessThan(0.7).or(size.lessThan(0.9)), () => { Return(); });
    If(visible(p, g.a.w.add(g.b.x)), () => { note(1, i); }); If(p.distance(u.eye.xyz).lessThan(u.reach).and(size.greaterThan(1.6)), () => { noteShade(6, ranges(u, p, g.a.w, g.b.x), i); });
  })().compute([1, 1, 1], [64]);
  // nothing but numbers: a corner knows from its own number which wall it belongs to and which corner of it that is
  const bare = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(18), 3)); return g; };
  const wallAt = (m, list) => { const c = vertexIndex.mod(6).toVar(), k = vec2(select(c.equal(1).or(c.equal(2)).or(c.equal(4)), 1, 0), select(c.equal(2).or(c.greaterThan(3)), 1, 0)).toVar(), i = seen.element(vertexIndex.div(6).add(starts[list])).toVar(), w = wallS.element(i).toVar(), g = part(i, w.w), p = xy(w.x).toVar(), h = xy(w.z).toVar(), d = xy(w.y).sub(p).toVar(), long = d.length().toVar(), s = p.add(d.mul(k.x)), top = h.y.min(g.top).max(h.x), y = h.x.add(top.sub(h.x).mul(k.y)); m.positionNode = g.foot.add(g.way(vec3(s.x, y, s.y))); return { ...g, long, y, h, d, k, flags: w.w.shiftRight(16) }; };
  const roofAt = (m, list) => { const c = vertexIndex.mod(3).toVar(), i = seen.element(vertexIndex.div(3).add(starts[list])).toVar(), w = roofS.element(i).toVar(), g = part(i, w.w), p = select(c.equal(0), xy(w.x), select(c.equal(1), xy(w.y), xy(w.z))), y = xy(w.w).y; m.positionNode = g.foot.add(g.way(vec3(p.x, y.min(g.top), p.y))); return { ...g, p }; };
  const meshes = [], show = (m, list) => { const g = bare(); g.setIndirect(drawsA, [list * 16]); const o = new THREE.Mesh(g, m); o.frustumCulled = false; if (list > 1) { o.layers.set(1 + ((list - 2) % RANGES)); o.castShadow = true; } else o.receiveShadow = true; meshes.push(o); };
  { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), g = wallAt(m, 0), n = varying(g.way(vec3(g.d.y, 0, g.d.x.negate()).div(g.long.max(0.01)))), at = varying(vec2(g.k.x.mul(g.long), g.y)), size = varying(vec2(g.long, g.h.y)), kind = flat(vec4(g.b.w, g.c.x, g.c.y, g.done)), flags = flat(float(g.flags));
    const along = vec3(n.z.negate(), 0, n.x), look = cameraPosition.sub(positionWorld).normalize(), local = vec3(look.dot(along), look.y, look.dot(n)), sort = kind.x.add(0.5).floor(), c = wallColour(at, size, fwidth(at).max(1e-4), sort, kind.y, kind.z, local, flags.add(0.5).floor()).toVar(), there = building(at, size, sort, kind.y, kind.w).toVar();
    m.colorNode = Fn(() => { there.lessThan(0).discard(); return vec4(select(there.lessThan(0.75), vec3(0.16, 0.05, 0.03), c.xyz), 1); })(); m.roughnessNode = c.w; m.metalnessNode = select(kind.x.greaterThan(5.5).and(kind.x.lessThan(7.5)).and(c.w.lessThan(0.5)), float(0.35), float(0)); m.normalNode = transformNormalToView(n).normalize(); show(m, 0); }
  { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.95 }), g = roofAt(m, 1), seed = flat(g.c.y), p = varying(g.p), year = flat(g.b.y), tone = seed.mul(17).fract(), c = select(tone.lessThan(0.45), vec3(0.09, 0.085, 0.08), select(tone.lessThan(0.8), vec3(0.2, 0.19, 0.175), vec3(0.42, 0.41, 0.39)));
    m.colorNode = vec4(select(year.lessThan(1845), vec3(0.17, 0.12, 0.09), c).mul(p.x.mul(0.7).sin().mul(p.y.mul(0.9).cos()).mul(0.06).add(1)), 1); m.normalNode = transformNormalToView(varying(g.way(vec3(0, 1, 0)))).normalize(); show(m, 1); }
  for (let r = 0; r < RANGES; r++) { const a = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), b = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); wallAt(a, 2 + r); show(a, 2 + r); roofAt(b, 6 + r); show(b, 6 + r); }
  return { meshes, passes: [wipe, cullWalls, cullRoofs], pages(n) { cullWalls.dispatchSize = cullRoofs.dispatchSize = [(n * PAGE) / 64, 1, 1]; }, draws: drawsA };
}
