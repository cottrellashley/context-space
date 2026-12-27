// Everything that stands in many places: houses that are gone, trees, piers, ships. One model for each sort in three grades of detail,
// and a list with a place, a size and the years for each. As with the buildings, the chip picks what to draw.
import * as THREE from 'three/webgpu';
import { atomicAdd, atomicStore, attribute, bool, cameraPosition, cos, float, Fn, fwidth, If, instanceIndex, mix, positionWorld, Return, select, sin, smoothstep, storage, transformNormalToView, uint, uniform, varying, vec2, vec3, vec4, wgslFn } from 'three/tsl';
import { wallColour } from './dress.js';
import { NAMES, THINGS } from './kit.js';

export const GRADES = [1, 0.5, 0.1], SHIPS = [NAMES.indexOf('sloop'), NAMES.indexOf('freighter')], TREES = [NAMES.indexOf('tree'), NAMES.indexOf('tree2')], TANK = NAMES.indexOf('tank');
/** Opens the packed list, and lets each thing stand on the ground. */
export function open(buffer, height) {
  const n = buffer.byteLength / 20, d = new DataView(buffer), out = new Float32Array(n * 12);
  for (let i = 0; i < n; i++) {
    const o = i * 20, x = d.getFloat32(o, true), z = d.getFloat32(o + 4, true), y = d.getInt16(o + 8, true), k = d.getUint8(o + 18), r = i * 12, afloat = k >= SHIPS[0] && k <= SHIPS[1];
    out[r] = x; out[r + 1] = y !== -32768 ? y * 0.02 - (x * x + z * z) / 12742000 : afloat || k === 8 ? -(x * x + z * z) / 12742000 : height(x, z); out[r + 2] = z; out[r + 3] = (d.getUint8(o + 14) / 256) * Math.PI * 2;
    out[r + 4] = d.getUint8(o + 15) / 100; out[r + 5] = d.getUint8(o + 16) / 100; out[r + 6] = d.getUint8(o + 17) / 100; out[r + 7] = k;
    const f = d.getUint16(o + 10, true), t = d.getUint16(o + 12, true); out[r + 8] = f === 0 ? -1e6 : 1500 + f / 100; out[r + 9] = t === 65535 ? 1e6 : 1500 + t / 100; out[r + 10] = d.getUint8(o + 19) / 255; out[r + 11] = 0;
  }
  return out;
}
const leafFn = wgslFn(`
fn leaf(p: vec3f, c: vec3f, own: f32, near: f32) -> vec4f {
  let q = p * 1.7; let i = floor(q); let f = fract(q); let h = fract(sin(dot(i, vec3f(12.7, 78.2, 37.7)) + own * 9.0) * 43758.5453); let g = fract(sin(dot(floor(p * 3.9), vec3f(39.3, 11.1, 83.1))) * 24634.6345);
  return vec4f(c * (0.62 + 0.62 * mix(0.5, h, 0.5 + 0.5 * near)) * mix(vec3f(1.0), vec3f(1.12, 1.0, 0.72), own), g);
}`);
export function crowd(things, u) {
  const N = things.length / 12, parts = NAMES.map((n) => GRADES.map((g) => THINGS[n](g))), M = parts.length;
  // one set of arrays with every model in it
  let v = 0, f = 0; for (const p of parts) for (const m of p) { v += m.at.length / 3; f += m.ix.length; }
  const at = new Float32Array(v * 3), no = new Float32Array(v * 3), on = new Float32Array(v * 4), of = new Float32Array(v * 4), ix = new Uint32Array(f), spans = []; let a = 0, b = 0;
  for (const p of parts) spans.push(p.map((m) => { at.set(m.at, a * 3); no.set(m.no, a * 3); on.set(m.on, a * 4); of.set(m.of, a * 4); for (let i = 0; i < m.ix.length; i++) ix[b + i] = m.ix[i] + a; const s = [b, m.ix.length]; a += m.at.length / 3; b += m.ix.length; return s; }));
  const many = new Uint32Array(M); for (let i = 0; i < N; i++) many[things[i * 12 + 7]]++;
  const kindsF = new Float32Array(M * 4); let first = 0;
  parts.forEach(([m], k) => { let lo = 1e9, hi = -1e9, r = 0; for (let i = 0; i < m.at.length; i += 3) { lo = Math.min(lo, m.at[i + 1]); hi = Math.max(hi, m.at[i + 1]); } const y = (lo + hi) / 2; for (let i = 0; i < m.at.length; i += 3) r = Math.max(r, Math.hypot(m.at[i], m.at[i + 1] - y, m.at[i + 2])); kindsF.set([y, r, first, many[k]], k * 4); first += many[k] * 3; });
  const T = storage(new THREE.StorageBufferAttribute(things, 4), 'vec4', N * 3).toReadOnly(), kinds = storage(new THREE.StorageBufferAttribute(kindsF, 4), 'vec4', M).toReadOnly();
  const seenA = new THREE.StorageBufferAttribute(new Uint32Array(first * 2), 1), seenW = storage(seenA, 'uint', first * 2), seen = storage(seenA, 'uint', first * 2).toReadOnly();
  const args = new Uint32Array(M * 3 * 5 * 2); for (let h = 0; h < 2; h++) for (let k = 0; k < M; k++) for (let g = 0; g < 3; g++) args.set([spans[k][g][1], 0, spans[k][g][0], 0, h * first + kindsF[k * 4 + 2] + g * many[k]], (h * M * 3 + k * 3 + g) * 5);
  const drawsA = new THREE.IndirectStorageBufferAttribute(args, 5), draws = storage(drawsA, 'uint', args.length).toAtomic();
  /** Where a thing is now and how large. Ships sail to and fro on their way, and young trees are small. */
  const stand = (i) => {
    const A = T.element(i.mul(3)).toVar(), B = T.element(i.mul(3).add(1)).toVar(), C = T.element(i.mul(3).add(2)).toVar(), k = B.w, ship = k.greaterThanEqual(SHIPS[0]).and(k.lessThanEqual(SHIPS[1])), tree = k.greaterThanEqual(TREES[0]).and(k.lessThanEqual(TREES[1]));
    const s = C.z.add(u.now.mul(float(4).add(C.z.mul(5))).div(1600)).fract().toVar(), on_ = smoothstep(0, 0.04, s).mul(smoothstep(1, 0.96, s));
    const p = A.xyz.add(vec3(sin(A.w), 0, cos(A.w)).mul(select(ship, s.sub(0.5).mul(1600), 0))).toVar();
    const come = u.when.sub(C.x).div(select(tree, float(32), u.span.max(0.9))).clamp(0, 1), go = C.y.sub(u.when).div(u.span.mul(0.5).max(0.5)).clamp(0, 1);
    const far = p.distance(u.eye.xyz).max(1).toVar(), px = u.eye.w.div(far).mul(5).toVar(), keep = select(tree, px.div(4.5).clamp(0.1, 1), 1).toVar();
    const grow = select(tree, mix(0.22, 1, come.pow(0.7)).mul(go).mul(keep.inverseSqrt().min(2.6)), come.mul(go)).toVar();
    return { p, B, C, turn: A.w, far, keep, size: select(tree.or(ship), B.xyz.mul(select(ship, on_.mul(come.mul(8).min(1)).mul(go.mul(8).min(1)), grow)), B.xyz.mul(vec3(1, grow, 1))).toVar(), there: u.when.greaterThanEqual(C.x).and(u.when.lessThan(C.y)).and(C.z.lessThanEqual(keep)) };
  };
  const wipe = Fn(() => { atomicStore(draws.element(instanceIndex.mul(5).add(1)), uint(0)); })().compute(M * 6);
  const cull = Fn(() => {
    const g = stand(instanceIndex); If(g.there.not(), () => { Return(); });
    const k = uint(g.B.w).toVar(), m = kinds.element(k).toVar(), s = g.size.x.max(g.size.y).max(g.size.z), p = g.p.add(vec3(0, m.x.mul(g.size.y), 0)).toVar(), r = m.y.mul(s).toVar(), size = r.mul(u.eye.w).div(g.far).toVar();
    If(size.lessThan(0.9), () => { Return(); });
    const grade = select(size.greaterThan(90), uint(0), select(size.greaterThan(16), uint(1), uint(2))).toVar();
    let inside = bool(true); for (let j = 0; j < 4; j++) inside = inside.and(u.planes.element(j).dot(vec4(p, 1)).greaterThan(r.negate()));
    const slot = k.mul(3).add(grade).toVar(), base = uint(m.z).add(grade.mul(uint(m.w))).toVar();
    If(inside, () => { const n = atomicAdd(draws.element(slot.mul(5).add(1)), uint(1)).toVar(); seenW.element(base.add(n)).assign(instanceIndex); });
    If(g.far.lessThan(u.reach).and(size.greaterThan(2.5)), () => { const n = atomicAdd(draws.element(slot.add(M * 3).mul(5).add(1)), uint(1)).toVar(); seenW.element(base.add(n).add(first)).assign(instanceIndex); });
  })().compute(N, [64]);
  const geo = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('normal', new THREE.BufferAttribute(no, 3)); g.setAttribute('lies', new THREE.BufferAttribute(on, 4)); g.setAttribute('made', new THREE.BufferAttribute(of, 4)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g; };
  const big = geo(), slots = (h) => [...Array(M * 3)].map((_, i) => (h * M * 3 + i) * 20);
  const placed = (m) => { const g = stand(seen.element(instanceIndex)), c = cos(g.turn), s = sin(g.turn), l = attribute('position', 'vec3').mul(g.size); m.positionNode = vec3(c.mul(l.x).add(s.mul(l.z)), l.y, c.mul(l.z).sub(s.mul(l.x))).add(g.p); return { ...g, c, s }; };
  const meshes = [];
  { const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide }), g = placed(m), n0 = attribute('normal', 'vec3').div(g.size.max(0.01)), n = varying(vec3(g.c.mul(n0.x).add(g.s.mul(n0.z)), n0.y, g.c.mul(n0.z).sub(g.s.mul(n0.x))).normalize());
    const w = attribute('lies', 'vec4'), across = mix(g.B.x, g.B.z, attribute('normal', 'vec3').x.abs()), o = varying(vec4(w.x.mul(across), w.y.mul(g.B.y), w.z.mul(across), w.w.mul(g.B.y))), of_ = varying(attribute('made', 'vec4')), own = varying(g.C.z), year = varying(g.C.x);
    const N3 = n.normalize(), along = vec3(N3.z, 0, N3.x.negate()), look = cameraPosition.sub(positionWorld).normalize(), local = vec3(look.dot(along), look.y, look.dot(N3)), wall = of_.x.greaterThan(-0.5);
    const c = wallColour(o.xy, o.zw, fwidth(o.xy).max(1e-4), of_.x.add(0.5).floor().max(0), of_.y.max(2), own.add(of_.z.mul(3.7)).fract(), local, float(1)), near = smoothstep(0.5, 0.03, fwidth(o.xy).length().add(fwidth(positionWorld).length().mul(0.5)));
    const leaf = leafFn(positionWorld, of_.yzw, own, near).toVar(), isLeaf = of_.x.lessThan(-1.5);
    m.colorNode = Fn(() => { const thin = N3.dot(look).abs(); isLeaf.and(thin.lessThan(0.42)).and(leaf.w.greaterThan(thin.mul(2.2).add(0.12))).and(near.greaterThan(0.05)).discard(); return vec4(select(wall, c.xyz, select(isLeaf, leaf.xyz, of_.yzw.mul(own.mul(0.24).add(0.88)))), 1); })();
    m.roughnessNode = select(wall, c.w, float(0.9)); m.normalNode = transformNormalToView(select(isLeaf, N3.add(leaf.w.sub(0.5).mul(0.7)).normalize(), N3)).normalize();
    const g2 = big; g2.setIndirect(drawsA, slots(0)); const q = new THREE.Mesh(g2, m); q.receiveShadow = true; meshes.push(q); }
  { const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); placed(m); const g = new THREE.BufferGeometry(); g.setAttribute('position', big.attributes.position); g.setIndex(big.index); g.setIndirect(drawsA, slots(1)); const q = new THREE.Mesh(g, m); q.layers.set(1); q.castShadow = true; meshes.push(q); }
  for (const o of meshes) o.frustumCulled = false;
  return { meshes, passes: [wipe, cull], draws: drawsA, count: N, many };
}
