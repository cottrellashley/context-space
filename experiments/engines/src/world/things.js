// Draws what stands in many places. For each picture the chip goes through every thing it holds, keeps what is there at the date and
// can be seen, sorts it by its model and its detail, and draws that. The page itself only says which pages are worth a look.
import * as THREE from 'three/webgpu';
import { atomicAdd, atomicLoad, atomicStore, attribute, bool, cameraPosition, cos, float, Fn, fwidth, If, instanceIndex, Loop, mix, positionWorld, Return, select, sin, smoothstep, storage, transformNormalToView, uint, varying, vec2, vec3, vec4, wgslFn } from 'three/tsl';
import { wallColour } from '../ny/dress.js';
import { PAGE } from './chip.js';
import { models, plain } from './kinds.js';
import { RANGES, ranges } from './shade.js';

/** The same over a whole face: a number that must not change from pixel to pixel. */
export const flat = (n) => varying(n).setInterpolation(THREE.InterpolationSamplingType.FLAT, THREE.InterpolationSamplingMode.FIRST);
export const GRADES = [1, 0.5, 0.1, 0], FROM = [90, 16, 5.5], G = GRADES.length; // four grades of detail, and from how many pixels the first three are used
const leafFn = wgslFn(`
fn leaf(p: vec3f, c: vec3f, own: f32, near: f32) -> vec4f {
  let q = p * 1.7; let i = floor(q); let h = fract(sin(dot(i, vec3f(12.7, 78.2, 37.7)) + own * 9.0) * 43758.5453); let g = fract(sin(dot(floor(p * 3.9), vec3f(39.3, 11.1, 83.1))) * 24634.6345);
  return vec4f(c * (0.62 + 0.62 * mix(0.5, h, 0.5 + 0.5 * near)) * mix(vec3f(1.0), vec3f(1.12, 1.0, 0.72), own), g);
}`);
export function things(chip, u, K, extra = []) {
  const all = [...models, ...extra], M = all.length, S = M * G, L = 1 + RANGES, room = chip.room.things, N = room * PAGE, parts = all.map((m) => GRADES.map((g) => (g ? m.make(g) : plain(m.make(0.1), m))));
  let v = 0, f = 0; for (const p of parts) for (const m of p) { v += m.at.length / 3; f += m.ix.length; }
  const at = new Float32Array(v * 3), no = new Float32Array(v * 3), on = new Float32Array(v * 4), of = new Float32Array(v * 4), ix = new Uint32Array(f), spans = []; let a = 0, b = 0;
  for (const p of parts) for (const m of p) { at.set(m.at, a * 3); no.set(m.no, a * 3); on.set(m.on, a * 4); of.set(m.of, a * 4); for (let i = 0; i < m.ix.length; i++) ix[b + i] = m.ix[i] + a; spans.push([b, m.ix.length]); a += m.at.length / 3; b += m.ix.length; }
  const kindsF = new Float32Array(M * 4); parts.forEach(([m], k) => { let lo = 1e9, hi = -1e9, r = 0; for (let i = 1; i < m.at.length; i += 3) { lo = Math.min(lo, m.at[i]); hi = Math.max(hi, m.at[i]); } const y = (lo + hi) / 2; for (let i = 0; i < m.at.length; i += 3) r = Math.max(r, Math.hypot(m.at[i], m.at[i + 1] - y, m.at[i + 2])); kindsF.set([y, r, all[k].tree ? 1 : all[k].ship ? 2 : 0, 0], k * 4); });
  const kinds = storage(new THREE.StorageBufferAttribute(kindsF, 4), 'vec4', M).toReadOnly(), pool = storage(chip.things, 'uvec4', N).toReadOnly(), pages = storage(chip.pagesOf.things, 'vec4', room * 3).toReadOnly(), active = storage(chip.active.things, 'uint', room).toReadOnly();
  const fresh = (n) => new THREE.StorageBufferAttribute(new Uint32Array(n), 1), seenA = fresh(N * 3), seenW = storage(seenA, 'uint', N * 3), seen = storage(seenA, 'uint', N * 3).toReadOnly(), marks = storage(fresh(N), 'uint', N), counts = storage(fresh(S * L), 'uint', S * L).toAtomic();
  const args = new Uint32Array(S * L * 5); for (let i = 0; i < S * L; i++) args.set([spans[i % S][1], 0, spans[i % S][0], 0, 0], i * 5);
  const drawsA = new THREE.IndirectStorageBufferAttribute(args, 5), draws = storage(drawsA, 'uint', args.length).toAtomic();
  /** Where a thing is now and how large. It comes and goes over some time: its own, or longer when time runs fast, so that nobody sees it jump. */
  const stand = (i) => {
    const page = i.div(PAGE).mul(3).toVar(), A = pages.element(page).toVar(), B = pages.element(page.add(1)).toVar(), C = pages.element(page.add(2)).toVar(), r = pool.element(i).toVar(), lo = (n) => float(n.bitAnd(0xffff)), hi = (n) => float(n.shiftRight(16)), byte = (n, k) => float(n.shiftRight(k).bitAnd(255));
    const f = hi(r.y), t = lo(r.z), from = select(f.lessThan(0.5), float(-1e9), B.x.add(f.div(B.y))).toVar(), to = select(t.greaterThan(65534.5), float(1e9), B.x.add(t.div(B.y))).toVar(), turn = byte(r.z, 16).mul((2 * Math.PI) / 256).toVar(), own = float(r.z.shiftRight(24)).div(255).toVar(), size = vec3(byte(r.w, 0), byte(r.w, 8), byte(r.w, 16)).mul(B.z).toVar(), sort = r.w.shiftRight(24).toVar(), kind = kinds.element(sort).toVar(), tree = kind.z.equal(1), ship = kind.z.equal(2);
    const s = own.add(u.now.mul(float(4).add(own.mul(5))).div(1600)).fract().toVar(), sail = smoothstep(0, 0.04, s).mul(smoothstep(1, 0.96, s));
    const local = vec3(lo(r.x).div(65535).mul(A.z).add(A.x), lo(r.y).mul(0.02).add(A.w), hi(r.x).div(65535).mul(A.z).add(A.y)).add(vec3(sin(turn), 0, cos(turn)).mul(select(ship, s.sub(0.5).mul(1600), 0))), slot = uint(C.x), p = K.out.element(slot).mul(vec4(local, 1)).xyz.toVar();
    const come = u.when.sub(from).div(select(tree, float(32), u.span.max(0.9))).clamp(0, 1), go = to.sub(u.when).div(u.span.mul(0.5).max(0.5)).clamp(0, 1), here = smoothstep(0, 0.7, u.now.sub(B.w));
    const far = p.distance(u.eye.xyz).max(1).toVar(), px = u.eye.w.div(far).toVar(), keep = select(tree, px.mul(5 / 4.5).clamp(0.1, 1), 1).toVar(), high = kind.y.mul(size.x.max(size.y).max(size.z)).toVar(), wide = high.mul(px).toVar(), some = smoothstep(0.9, 2.2, wide);
    const grown = select(tree, mix(0.22, 1, come.pow(0.7)).mul(go).mul(keep.inverseSqrt().min(2.6)).mul(smoothstep(0, 0.08, keep.sub(own).add(0.02))), come.mul(go).mul(some)).mul(here).toVar();
    const full = select(tree.or(ship), size.mul(select(ship, sail.mul(come.mul(8).min(1)).mul(go.mul(8).min(1)).mul(here), grown)), size.mul(vec3(1, grown, 1))).toVar();
    return { p, from, own, turn, far, px, sort, kind, slot, size: full, there: u.when.greaterThanEqual(from).and(u.when.lessThan(to)).and(own.lessThanEqual(keep.add(0.001))).and(grown.greaterThan(0.001)), count: uint(C.y) };
  };
  const wipe = Fn(() => { atomicStore(counts.element(instanceIndex), uint(0)); })().compute(S * L);
  const each = () => { const i = instanceIndex, page = active.element(i.div(PAGE)).toVar(); return page.mul(PAGE).add(i.mod(PAGE)).toVar(); };
  const cull = Fn(() => {
    const i = each(); marks.element(i).assign(uint(0)); If(i.mod(PAGE).greaterThanEqual(uint(pages.element(i.div(PAGE).mul(3).add(2)).y)), () => { Return(); });
    const g = stand(i); If(g.there.not(), () => { Return(); });
    const p = g.p.add(vec3(0, g.kind.x.mul(g.size.y), 0)).toVar(), r = g.kind.y.mul(g.size.x.max(g.size.y).max(g.size.z)).toVar(), size = r.mul(g.px).toVar(); If(size.lessThan(0.8), () => { Return(); });
    const grade = select(size.greaterThan(FROM[0]), uint(0), select(size.greaterThan(FROM[1]), uint(1), select(size.greaterThan(FROM[2]), uint(2), uint(3)))).toVar(), slot = g.sort.mul(G).add(grade).toVar(), mark = uint(0).toVar();
    let inside = bool(true); for (let j = 0; j < 4; j++) inside = inside.and(u.planes.element(j).dot(vec4(p, 1)).greaterThan(r.negate()));
    If(inside, () => { mark.assign(uint(1)); });
    If(g.far.lessThan(u.reach).and(size.greaterThan(2.5)), () => { mark.assign(mark.bitOr(ranges(u, p, r, r.add(g.kind.x.mul(g.size.y))).shiftLeft(1))); });
    If(mark.greaterThan(0), () => { for (let l = 0; l < L; l++) If(mark.shiftRight(l).bitAnd(1).equal(1), () => { atomicAdd(counts.element(slot.add(l * S)), uint(1)); }); mark.assign(mark.bitOr(slot.shiftLeft(8))); });
    marks.element(i).assign(mark);
  })().compute([1, 1, 1], [64]);
  const sum = Fn(() => { const run = uint(0).toVar(); Loop(S * L, ({ i }) => { const n = atomicLoad(counts.element(i)).toVar(), o = uint(i).mul(5).toVar(); atomicStore(draws.element(o.add(4)), run); atomicStore(draws.element(o.add(1)), uint(0)); run.addAssign(n); }); })().compute(1, [1]);
  const sort = Fn(() => {
    const i = each(), m = marks.element(i).toVar(); If(m.equal(0), () => { Return(); });
    const slot = m.shiftRight(8).toVar(); for (let l = 0; l < L; l++) If(m.shiftRight(l).bitAnd(1).equal(1), () => { const o = slot.add(l * S).mul(5).toVar(), n = atomicAdd(draws.element(o.add(1)), uint(1)).toVar(); seenW.element(atomicLoad(draws.element(o.add(4))).add(n)).assign(i); });
  })().compute([1, 1, 1], [64]);
  const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.BufferAttribute(at, 3)); g0.setAttribute('normal', new THREE.BufferAttribute(no, 3)); g0.setAttribute('lies', new THREE.BufferAttribute(on, 4)); g0.setAttribute('made', new THREE.BufferAttribute(of, 4)); g0.setIndex(new THREE.BufferAttribute(ix, 1));
  const slots = (h, only) => [...Array(S)].map((_, i) => i).filter((i) => !only || only.has((i / G) | 0)).map((i) => (h * S + i) * 20);
  const placed = (m) => { const g = stand(seen.element(instanceIndex)), c = cos(g.turn), s = sin(g.turn), l = attribute('position', 'vec3').mul(g.size), O = K.out.element(g.slot), way = (q) => O.mul(vec4(vec3(c.mul(q.x).add(s.mul(q.z)), q.y, c.mul(q.z).sub(s.mul(q.x))), 0)).xyz; m.positionNode = way(l).add(g.p); return { ...g, way }; };
  const meshes = [];
  { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), g = placed(m), n = varying(g.way(attribute('normal', 'vec3').div(g.size.max(0.01))).normalize());
    const w = attribute('lies', 'vec4'), across = mix(g.size.x, g.size.z, attribute('normal', 'vec3').x.abs()), o = varying(vec4(w.x.mul(across), w.y.mul(g.size.y), w.z.mul(across), w.w.mul(g.size.y))), of_ = flat(attribute('made', 'vec4')), own = flat(g.own);
    const N3 = n.normalize(), along = vec3(N3.z, 0, N3.x.negate()), look = cameraPosition.sub(positionWorld).normalize(), local = vec3(look.dot(along), look.y, look.dot(N3)), wall = of_.x.greaterThan(-0.5);
    const c = wallColour(o.xy, o.zw, fwidth(o.xy).max(1e-4), of_.x.add(0.5).floor().max(0), of_.y.max(2), own.add(of_.z.mul(3.7)).add(select(wall.and(of_.w.greaterThan(0.5)), o.x.div(7.62).floor().mul(0.618), float(0))).fract(), local, float(1)), near = smoothstep(0.5, 0.03, fwidth(o.xy).length().add(fwidth(positionWorld).length().mul(0.5)));
    const leaf = leafFn(positionWorld, of_.yzw, own, near).toVar(), isLeaf = of_.x.lessThan(-1.5);
    m.colorNode = Fn(() => { const thin = N3.dot(look).abs(); isLeaf.and(thin.lessThan(0.42)).and(leaf.w.greaterThan(thin.mul(2.2).add(0.12))).and(near.greaterThan(0.05)).discard(); return vec4(select(wall, c.xyz, select(isLeaf, leaf.xyz, of_.yzw.mul(own.mul(0.24).add(0.88)))), 1); })();
    m.roughnessNode = select(wall, c.w, float(0.9)); m.normalNode = transformNormalToView(select(isLeaf, N3.add(leaf.w.sub(0.5).mul(0.7)).normalize(), N3)).normalize();
    g0.setIndirect(drawsA, slots(0)); const q = new THREE.Mesh(g0, m); q.receiveShadow = true; meshes.push(q); }
  // the same without its colours, once for each range of the shadows
  { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); placed(m); for (let l = 1; l < L; l++) { const g = new THREE.BufferGeometry(); g.setAttribute('position', g0.attributes.position); g.setIndex(g0.index); g.setIndirect(drawsA, slots(l)); const q = new THREE.Mesh(g, m); q.layers.set(l); q.castShadow = true; meshes.push(q); } }
  for (const o of meshes) o.frustumCulled = false;
  return { meshes, passes: [wipe, cull, sum, sort], pages(n) { cull.dispatchSize = sort.dispatchSize = [(n * PAGE) / 64, 1, 1]; }, draws: drawsA, slots: S, lists: L,
    /** Only the sorts that are on the chip at all have to be asked for. */
    sorts(only) { meshes.forEach((q, l) => { q.geometry.indirectOffset = slots(l, only); }); }, names: all.map((m) => m.name) };
}
