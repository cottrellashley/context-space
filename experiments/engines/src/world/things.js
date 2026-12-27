// Draws what stands in many places. For each picture the chip goes through every thing it holds, keeps what is there at the date and
// can be seen, sorts it by its model and its detail, and draws that. The page itself only says which pages are worth a look.
import * as THREE from 'three/webgpu';
import { atomicAdd, atomicLoad, atomicStore, attribute, bool, cameraPosition, cos, dot, float, Fn, fwidth, If, instanceIndex, Loop, mix, positionWorld, Return, screenCoordinate, select, sin, smoothstep, storage, transformNormalToView, uint, varying, vec2, vec3, vec4, wgslFn } from 'three/tsl';
import { wallColour } from '../ny/dress.js';
import { PAGE } from './chip.js';
import { GRADES as G, LIES, LISTS as L, MADE, SORTS } from './forms.js';
import { ranges } from './shade.js';

/** The same over a whole face: a number that must not change from pixel to pixel. */
export const flat = (n) => varying(n).setInterpolation(THREE.InterpolationSamplingType.FLAT, THREE.InterpolationSamplingMode.FIRST);
const leafFn = wgslFn(`
fn leaf(p: vec3f, c: vec3f, own: f32, near: f32) -> vec4f {
  let q = p * 1.7; let i = floor(q); let h = fract(sin(dot(i, vec3f(12.7, 78.2, 37.7)) + own * 9.0) * 43758.5453); let g = fract(sin(dot(floor(p * 3.9), vec3f(39.3, 11.1, 83.1))) * 24634.6345);
  return vec4f(c * (0.62 + 0.62 * mix(0.5, h, 0.5 + 0.5 * near)) * mix(vec3f(1.0), vec3f(1.12, 1.0, 0.72), own), g);
}`);
export function things(chip, u, K, forms) {
  const S = SORTS * G, room = chip.room.things, N = room * PAGE;
  const kinds = storage(forms.kinds, 'vec4', SORTS * 2).toReadOnly(), pool = storage(chip.things, 'uvec4', N).toReadOnly(), pages = storage(chip.pagesOf.things, 'vec4', room * 3).toReadOnly(), active = storage(chip.active.things, 'uint', room).toReadOnly();
  const fresh = (n) => new THREE.StorageBufferAttribute(new Uint32Array(n), 1), seenA = fresh(N * 3), seenW = storage(seenA, 'uint', N * 3), seen = storage(seenA, 'uint', N * 3).toReadOnly(), marks = storage(fresh(N), 'uint', N), counts = storage(fresh(S * L), 'uint', S * L).toAtomic(), draws = storage(forms.draws, 'uint', S * L * 5).toAtomic();
  /** Where a thing is now and how large. It comes and goes over some time: its own, or longer when time runs fast, so that nobody sees it jump. */
  const stand = (i) => {
    const page = i.div(PAGE).mul(3).toVar(), A = pages.element(page).toVar(), B = pages.element(page.add(1)).toVar(), C = pages.element(page.add(2)).toVar(), r = pool.element(i).toVar(), lo = (n) => float(n.bitAnd(0xffff)), hi = (n) => float(n.shiftRight(16)), byte = (n, k) => float(n.shiftRight(k).bitAnd(255));
    const f = hi(r.y), t = lo(r.z), from = select(f.lessThan(0.5), float(-1e9), B.x.add(f.div(B.y))).toVar(), to = select(t.greaterThan(65534.5), float(1e9), B.x.add(t.div(B.y))).toVar(), turn = byte(r.z, 16).mul((2 * Math.PI) / 256).add(C.z).toVar(), own = float(r.z.shiftRight(24)).div(255).toVar(), size = vec3(byte(r.w, 0), byte(r.w, 8), byte(r.w, 16)).mul(B.z).toVar(), sort = r.w.shiftRight(24).toVar(), kind = kinds.element(sort.mul(2)).toVar(), tree = kind.z.equal(1), ship = kind.z.equal(2), built = kind.z.equal(3);
    const s = own.add(u.now.mul(float(4).add(own.mul(5))).div(1600)).fract().toVar(), sail = smoothstep(0, 0.04, s).mul(smoothstep(1, 0.96, s));
    const local = vec3(lo(r.x).div(65535).mul(A.z).add(A.x), lo(r.y).mul(0.02).add(A.w), hi(r.x).div(65535).mul(A.z).add(A.y)).add(vec3(sin(turn), 0, cos(turn)).mul(select(ship, s.sub(0.5).mul(1600), 0))), slot = uint(C.x), p = K.out.element(slot).mul(vec4(local, 1)).xyz.toVar();
    const come = u.when.sub(from).div(select(tree, float(32), u.span.max(0.9))).clamp(0, 1), go = to.sub(u.when).div(u.span.mul(0.5).max(0.5)).clamp(0, 1), here = smoothstep(0, 0.7, u.now.sub(B.w));
    const far = p.distance(u.eye.xyz).max(1).toVar(), px = u.eye.w.div(far).toVar(), keep = select(tree, px.mul(5 / 4.5).clamp(0.1, 1), 1).toVar(), high = kind.y.mul(size.x.max(size.y).max(size.z)).toVar(), wide = high.mul(px).toVar(), some = smoothstep(0.9, 2.2, wide);
    const grown = select(tree, mix(0.22, 1, come.pow(0.7)).mul(go).mul(keep.inverseSqrt().min(2.6)).mul(smoothstep(0, 0.08, keep.sub(own).add(0.02))), come.mul(go).mul(some)).mul(here).toVar();
    // what is built rises stone by stone in the years that it took, and when its time is over it fades. It never sinks
    const risen = select(C.w.greaterThan(0), u.when.sub(from).div(C.w.max(u.span)).clamp(0, 1), 1).toVar(), over = u.when.sub(to).div(u.span.mul(0.5).max(0.15)).clamp(0, 1), fade = select(built, here.mul(some).mul(over.oneMinus()), 1).toVar();
    const full = select(built, size, select(tree.or(ship), size.mul(select(ship, sail.mul(come.mul(8).min(1)).mul(go.mul(8).min(1)).mul(here), grown)), size.mul(vec3(1, grown, 1)))).toVar();
    return { p, from, own, turn, far, px, sort, kind, slot, size: full, risen, fade, age: u.when.sub(from).sub(C.w), there: u.when.greaterThanEqual(from).and(select(built, fade.greaterThan(0.01), u.when.lessThan(to).and(own.lessThanEqual(keep.add(0.001))).and(grown.greaterThan(0.001)))) };
  };
  const wipe = Fn(() => { atomicStore(counts.element(instanceIndex), uint(0)); })().compute(S * L);
  const each = () => { const i = instanceIndex, page = active.element(i.div(PAGE)).toVar(); return page.mul(PAGE).add(i.mod(PAGE)).toVar(); };
  const cull = Fn(() => {
    const i = each(); marks.element(i).assign(uint(0)); If(i.mod(PAGE).greaterThanEqual(uint(pages.element(i.div(PAGE).mul(3).add(2)).y)), () => { Return(); });
    const g = stand(i); If(g.there.not(), () => { Return(); });
    const p = g.p.add(vec3(0, g.kind.x.mul(g.size.y), 0)).toVar(), r = g.kind.y.mul(g.size.x.max(g.size.y).max(g.size.z)).toVar(), size = r.mul(g.px).toVar(); If(size.lessThan(0.8), () => { Return(); });
    const from = kinds.element(g.sort.mul(2).add(1)).toVar(), grade = select(size.greaterThan(from.x), uint(0), select(size.greaterThan(from.y), uint(1), select(size.greaterThan(from.z), uint(2), uint(3)))).toVar(), slot = g.sort.mul(G).add(grade).toVar(), mark = uint(0).toVar();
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
  const net = (shade) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', forms.at); g.setAttribute('nor', forms.nor); if (!shade) { g.setAttribute('lies', forms.lies); g.setAttribute('made', forms.made); } g.setIndex(forms.ix); g.setIndirect(forms.draws, []); return g; };
  const placed = (m) => { const g = stand(seen.element(instanceIndex)), c = cos(g.turn), s = sin(g.turn), O = K.out.element(g.slot), a = g.kind.w.mul(u.now), p = cos(a), r = sin(a), axis = kinds.element(g.sort.mul(2).add(1)).w;
    // what turns on itself, such as the sails of a mill, does so by the clock on the wall
    const spun = (q) => select(g.kind.w.equal(0), q, select(axis.greaterThan(1.5), vec3(p.mul(q.x).sub(r.mul(q.y)), r.mul(q.x).add(p.mul(q.y)), q.z), select(axis.lessThan(0.5), vec3(q.x, p.mul(q.y).sub(r.mul(q.z)), r.mul(q.y).add(p.mul(q.z))), vec3(p.mul(q.x).add(r.mul(q.z)), q.y, p.mul(q.z).sub(r.mul(q.x)))))), l = spun(attribute('position', 'vec3').mul(g.size)), way = (v) => { const q = spun(v).toVar(); return O.mul(vec4(vec3(c.mul(q.x).add(s.mul(q.z)), q.y, c.mul(q.z).sub(s.mul(q.x))), 0)).xyz; }, stood = (q) => O.mul(vec4(vec3(c.mul(q.x).add(s.mul(q.z)), q.y, c.mul(q.z).sub(s.mul(q.x))), 0)).xyz; m.positionNode = stood(l).add(g.p); return { ...g, way }; };
  /** Whether a spot of something that is built stands yet, and still. */
  const stands = (g) => { const order = varying(attribute('nor', 'vec4').w), risen = flat(g.risen), fade = flat(g.fade), grain = dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715)).fract().mul(52.9829189).fract(); return order.lessThanEqual(risen).and(grain.lessThan(fade)); };
  const meshes = [];
  { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), g = placed(m), normal = attribute('nor', 'vec4').xyz, n = varying(g.way(normal.div(g.size.max(0.01))).normalize());
    const w = attribute('lies', 'vec4').mul(LIES[0]).add(LIES[1]), across = mix(g.size.x, g.size.z, normal.x.abs()), o = varying(vec4(w.x.mul(across), w.y.mul(g.size.y), w.z.mul(across), w.w.mul(g.size.y))), of_ = flat(attribute('made', 'vec4').mul(MADE[0]).add(MADE[1])), own = flat(g.own), age = flat(g.age), part = own.mul(7.31).fract(), tone = select(flat(g.kind.z).greaterThan(2.5), vec3(1), vec3(1, mix(0.94, 1.06, part), mix(0.86, 1.12, part)).mul(own.mul(0.46).add(0.74))); // neighbours are never quite the same; what has a form of its own is as it is
    const N3 = n.normalize(), along = vec3(N3.z, 0, N3.x.negate()), look = cameraPosition.sub(positionWorld).normalize(), local = vec3(look.dot(along), look.y, look.dot(N3)), wall = of_.x.greaterThan(-0.5);
    const c = wallColour(o.xy, o.zw, fwidth(o.xy).max(1e-4), of_.x.add(0.5).floor().max(0), of_.y.max(2), own.add(of_.z.mul(3.7)).add(select(wall.and(of_.w.greaterThan(0.5)), o.x.div(7.62).floor().mul(0.618), float(0))).fract(), local, float(1)), near = smoothstep(0.5, 0.03, fwidth(o.xy).length().add(fwidth(positionWorld).length().mul(0.5)));
    const leaf = leafFn(positionWorld, of_.yzw, own, near).toVar(), isCopper = of_.x.lessThan(-2.5), isLeaf = of_.x.lessThan(-1.5).and(isCopper.not()), there = stands(g);
    const copper = mix(mix(vec3(0.36, 0.15, 0.07), vec3(0.105, 0.06, 0.04), smoothstep(0, 4, age)), of_.yzw, smoothstep(9, 30, age)); // new, then brown, then green
    m.colorNode = Fn(() => { const thin = N3.dot(look).abs(); there.not().or(isLeaf.and(thin.lessThan(0.42)).and(leaf.w.greaterThan(thin.mul(2.2).add(0.12))).and(near.greaterThan(0.05))).discard(); return vec4(select(wall, c.xyz, select(isLeaf, leaf.xyz, select(isCopper, copper, of_.yzw).mul(tone))), 1); })();
    m.roughnessNode = select(wall, c.w, float(0.9)); m.normalNode = transformNormalToView(select(isLeaf, N3.add(leaf.w.sub(0.5).mul(0.7)).normalize(), N3)).normalize();
    const q = new THREE.Mesh(net(false), m); q.receiveShadow = true; meshes.push({ q, l: 0 }); }
  // the same without its colours, once for each range of the shadows. What rises bit by bit goes on its own, because its shadow has to be cut
  { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }), b = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); placed(m); b.maskNode = stands(placed(b)); for (let l = 1; l < L; l++) for (const built of [false, true]) { const q = new THREE.Mesh(net(true), built ? b : m); q.layers.set(l); q.castShadow = true; meshes.push({ q, l, built }); } }
  for (const { q } of meshes) q.frustumCulled = false;
  return { meshes: meshes.map((m) => m.q), passes: [wipe, cull, sum, sort], pages(n) { cull.dispatchSize = sort.dispatchSize = [(n * PAGE) / 64, 1, 1]; }, draws: forms.draws, slots: S, lists: L,
    /** Only the forms that are on the chip and near have to be asked for. */
    sorts(list) { for (const { q, l, built } of meshes) q.geometry.indirectOffset = list.filter((f) => built === undefined || built === (f.what === 3)).flatMap((f) => [...Array(G)].map((_, g) => (l * S + f.number * G + g) * 20)); } };
}
