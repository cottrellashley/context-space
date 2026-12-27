// The ground: one surface for the whole Earth, from orbit down to a street. It is a net whose meshes grow with the distance from the
// middle of the view. At each point it asks the maps that lie there, the closest one last, so that nothing is ever exchanged for
// something else: a closer map only comes in over a coarser one.
import * as THREE from 'three/webgpu';
import { acos, atan, attribute, bool, cos, cross, dFdx, dFdy, float, Fn, fwidth, If, instanceIndex, int, ivec2, max, mix, normalize, property, select, sin, smoothstep, texture, textureLoad, transformNormalToView, uniform, uniformArray, varyingProperty, vec2, vec3, vec4, wgslFn } from 'three/tsl';
import { landFn, noiseFn } from '../ny/ground.js';
import { axes, direction, dot, EARTH } from './event.js';

const N = 96, HALF = [2_500_000, 320_000]; // cells across the net; how far the two wide boxes round a place go
export const SLOTS = 2, FRAMES = 40; // places with maps of their own; spots on the Earth from which things are measured, those places first
const soft2 = wgslFn(`fn soft2(p: vec2f) -> vec2f { let e = 0.35; let a = soft(p); return vec2f(a - soft(p + vec2f(e, 0.0)), a - soft(p + vec2f(0.0, e))) / e * 1.6; }`, [noiseFn]);
const cloudFn = wgslFn(`
fn clouds(d: vec3f, t: f32) -> f32 {
  var p = d * 6.0 + vec3f(t * 0.0016, 0.0, t * 0.0009); var w = vec3f(0.0); var a = 0.5; var s = 0.0; var q = p;
  w = vec3f(puff(p * 1.3 + 3.1), puff(p * 1.3 + 17.7), puff(p * 1.3 + 41.3)) - 0.5; p = p + w * 1.5; q = p;
  for (var i = 0; i < 8; i++) { s += a * puff(q); q = q * 2.17 + vec3f(1.7, 9.2, 4.1); a *= 0.55; }
  let belt = 0.06 * cos(asin(clamp(d.z, -1.0, 1.0)) * 6.0); return smoothstep(0.62 - belt, 0.93 - belt, s);
}`, [wgslFn(`
fn puff(p: vec3f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f); let n = i.x + i.y * 57.0 + i.z * 113.0;
  let h = fract(sin(vec4f(n, n + 1.0, n + 57.0, n + 58.0) * 0.1031) * 43758.5453); let g = fract(sin(vec4f(n + 113.0, n + 114.0, n + 170.0, n + 171.0) * 0.1031) * 43758.5453);
  let a = mix(mix(h.x, h.y, u.x), mix(h.z, h.w, u.x), u.y); let b = mix(mix(g.x, g.y, u.x), mix(g.z, g.w, u.x), u.y); return mix(a, b, u.z);
}`)]);

export class Earth {
  constructor(chip, ahead, folder, u) {
    this.chip = chip; this.ahead = ahead; this.folder = folder; this.u = u; this.places = []; this.copies = { earth: null, slots: [...Array(SLOTS)].map(() => ({})) };
    const T = (this.t = {
      earth: chip.picture(4096, 2048, 'rgba8unorm', { round: true }), earthH: chip.picture(2048, 1024, 'r32float', { small: false }), earthS: chip.picture(2048, 1024, 'rg8unorm', { round: true }),
      box: chip.picture(1024, 1024, 'rgba8unorm', { layers: 2 * SLOTS }), boxH: chip.picture(1024, 1024, 'r32float', { layers: 2 * SLOTS, small: false }), boxS: chip.picture(1024, 1024, 'rg8unorm', { layers: 2 * SLOTS }),
      wide: chip.picture(1024, 1024, 'rgba8unorm', { layers: SLOTS }), wideH: chip.picture(512, 512, 'r32float', { layers: SLOTS, small: false }), wideS: chip.picture(512, 512, 'rg8unorm', { layers: SLOTS }),
      fine: chip.picture(1024, 1024, 'rgba8unorm', { layers: SLOTS }), land: chip.picture(2048, 2048, 'rgba8unorm', { layers: SLOTS }), fineH: chip.picture(1024, 1024, 'r32float', { layers: SLOTS, small: false }), fineS: chip.picture(1024, 1024, 'rg8unorm', { layers: SLOTS }),
    });
    const mats = (n) => [...Array(n)].map(() => new THREE.Matrix4()), fours = (n, v = 0) => [...Array(n)].map(() => new THREE.Vector4(v, v, v, v));
    this.k = { into: uniformArray(mats(SLOTS), 'mat4'), out: uniformArray(mats(FRAMES), 'mat4'), globe: uniform(new THREE.Matrix3()), here: uniformArray(fours(SLOTS), 'vec4'), fine: uniformArray(fours(SLOTS, 1), 'vec4'), wide: uniformArray(fours(SLOTS, 1), 'vec4'), year: uniformArray(fours(SLOTS, 1), 'vec4'), rings: uniformArray(fours(24), 'vec4'), clouds: uniform(0), whole: uniform(0) };
    this.mesh = this.build(T, this.k);
  }
  /** Fetches the picture of the whole Earth. Without it nothing is shown at all; it is small and always stays. */
  async open() {
    const f = this.folder + 'earth/', info = (this.info = await (await fetch(f + 'earth.json')).json()), e = info.earth, A = this.ahead;
    const [c, h] = await Promise.all([A.ask('colour', { url: f + e.colour.file, shore: f + e.shore.file, form: e.shore }), A.ask('heights', { url: f + e.heights.file, form: e.heights, step: e.step, low: e.low, size: [(2 * Math.PI * EARTH) / e.heights.w, (Math.PI * EARTH) / e.heights.h], slope: 14, round: true })]);
    this.copies.earth = { v: h.heights, w: e.heights.w, h: e.heights.h }; const all = []; const P = (t, l) => all.push(new Promise((ok) => this.chip.paint(t, 0, l, 1e9, ok)));
    P(this.t.earth, c.levels); P(this.t.earthH, h.levels); P(this.t.earthS, h.slopes); this.k.whole.value = 1; return Promise.all(all);
  }
  /** Gives a place its layer of the maps. They are fetched when the view comes near. */
  add(place) {
    const s = this.places.length; if (s >= SLOTS) throw new Error('no layer left'); this.places.push(Object.assign(place, { slot: s, A: axes(place.lon, place.lat), o: direction(place.lon, place.lat), stage: [0, 0, 0, 0] }));
    this.k.fine.array[s].set(...place.fine); this.k.wide.array[s].set(...place.wide); this.k.year.array[s].set(place.year[0], place.year[1], place.dry ?? 0, 0); return s;
  }
  /** `worth` says for each place how much it matters now. The four maps of a place come in their order, from the widest. */
  look(worth) {
    this.places.forEach((p, s) => {
      const w = worth[s], reach = [1e-9, 0.02, 0.12, 0.3]; for (let i = 0; i < 4; i++) if (p.stage[i] === 0 && w > reach[i]) { p.stage[i] = 1; this.fetch(p, s, i, w).catch((e) => { console.log('map', String(e)); p.stage[i] = 0; }); }
    });
  }
  async fetch(p, s, i, w) {
    const A = this.ahead, C = this.chip, T = this.t, all = [], put = (t, layer, levels) => all.push(new Promise((ok) => C.paint(t, layer, levels, 1000 + w * 100 - i, ok))), copy = this.copies.slots[s];
    if (i < 2) {
      const b = this.info.boxes.filter((q) => q.place === p.name)[i], f = this.folder + 'earth/', step = (2 * b.half) / (b.heights.w - 1), [c, h] = await Promise.all([A.ask('colour', { url: f + b.colour.file, shore: f + b.shore.file, form: b.shore }), A.ask('heights', { url: f + b.heights.file, form: b.heights, step: b.step, low: b.low, size: [step, step], slope: i ? 5 : 10 })]);
      put(T.box, 2 * s + i, c.levels); put(T.boxH, 2 * s + i, h.levels); put(T.boxS, 2 * s + i, h.slopes); copy[i] = { v: h.heights, w: b.heights.w, h: b.heights.h, box: [-b.half, -b.half, b.half, b.half] };
    } else {
      const name = i === 2 ? 'wide' : 'fine', f = `${this.folder}${p.name}/`, m = p.maps, box = p[name], hm = m[`heights-${name}`], size = [(box[2] - box[0]) / (hm.w - 1), (box[3] - box[1]) / (hm.h - 1)];
      const [y, h, l] = await Promise.all([A.ask('map', { url: f + `years-${name}.gz`, form: m[`years-${name}`] }), A.ask('heights', { url: f + hm.file, form: hm, step: 0.02, low: p.base ?? 0, size, slope: 5 }), i === 3 ? A.ask('map', { url: f + 'land-fine.gz', form: m['land-fine'] }) : null]);
      put(T[name], s, y.levels); put(T[name + 'H'], s, h.levels); put(T[name + 'S'], s, h.slopes); if (l) put(T.land, s, l.levels); copy[i] = { v: h.heights, w: hm.w, h: hm.h, box };
    }
    await Promise.all(all); p.stage[i] = 2;
  }
  /** Called for each picture: maps that have come fade in over half a second. */
  step(dt) { let busy = false; this.places.forEach((p, s) => { const v = this.k.here.array[s], a = [v.x, v.y, v.z, v.w]; for (let i = 0; i < 4; i++) if (p.stage[i] === 2 && a[i] < 1) { a[i] = Math.min(1, a[i] + dt * 2); busy = true; } v.set(...a); }); return busy; }
  /** The height of the ground over the sea at a spot, for the eye. The same reading as in the shader. */
  height(lon, lat) {
    const read = (m, a, b, round) => { a = round ? ((a % m.w) + m.w) % m.w : Math.min(m.w - 1.001, Math.max(0, a)); b = Math.min(m.h - 1.001, Math.max(0, b)); const i = Math.floor(a), j = Math.floor(b), x = a - i, y = b - j, k = round ? (i + 1) % m.w : i + 1, o = j * m.w; return (m.v[o + i] * (1 - x) + m.v[o + k] * x) * (1 - y) + (m.v[o + m.w + i] * (1 - x) + m.v[o + m.w + k] * x) * y; };
    const e = this.copies.earth; if (!e) return 0; let h = Math.max(0, read(e, ((lon + 180) / 360) * e.w - 0.5, ((90 - lat) / 180) * e.h - 0.5, true)); const d = direction(lon, lat);
    this.places.forEach((p, s) => {
      if (dot(d, p.o) < 0.5) return; const x = dot(p.A[0], d) * EARTH, z = dot(p.A[2], d) * EARTH, v = this.k.here.array[s], a = [v.x, v.y, v.z, v.w];
      for (let i = 0; i < 4; i++) { const m = this.copies.slots[s][i]; if (!m || !a[i]) continue; const [x0, z0, x1, z1] = m.box, q = 2 * Math.min((x - x0) / (x1 - x0), (x1 - x) / (x1 - x0), (z - z0) / (z1 - z0), (z1 - z) / (z1 - z0)); if (q <= 0) continue; const t = Math.min(1, q / 0.1), y = read(m, ((x - x0) / (x1 - x0)) * (m.w - 1), ((z - z0) / (z1 - z0)) * (m.h - 1)); h += ((i < 2 ? Math.max(0, y) : y) - h) * t * t * (3 - 2 * t) * a[i]; }
    });
    return h;
  }
  /** Lays the net round the middle of the view. `at` is where that is in metres of the nearest place, if one is near. */
  lay(scale, at) {
    const k0 = Math.floor(Math.log2(Math.max(scale, 30) / 420)), top = Math.ceil(Math.log2((Math.PI * EARTH) / (N / 2))), n = Math.min(23, top - k0);
    for (let k = 0; k <= n; k++) { const s = 2 ** (k0 + k), m = (v) => (at ? v - Math.floor(v / (2 * s)) * 2 * s : 0); this.k.rings.array[k].set(s, at ? m(at[0]) : 0, at ? m(at[1]) : 0, 0); }
    this.mesh.children[1].count = n; this.mesh.children[1].geometry.instanceCount = n;
  }
  build(T, K) {
    const u = this.u, vP = varyingProperty('vec3', 'vSea'), vUp = varyingProperty('vec3', 'vUp'), vAt = varyingProperty('vec3', 'vAt'), PI = Math.PI;
    /** Between the four numbers round a spot. The chip cannot do this by itself for heights as exact as these. */
    const read = (t, layer, q, w, h, round) => { const p = vec2(round ? q.x : q.x.clamp(0, w - 1.001), q.y.clamp(0, h - 1.001)).toVar(), i = p.floor().toVar(), f = p.sub(i).toVar(), L = (a, b) => { const x = int(i.x).add(a), n = textureLoad(t, ivec2(round ? x.add(w).mod(w) : x, int(i.y).add(b))); return (layer === null ? n : n.depth(layer)).x; }; return mix(mix(L(0, 0), L(1, 0), f.x), mix(L(0, 1), L(1, 1), f.x), f.y); };
    const edge = (p, b) => { const s = b.zw.sub(b.xy), a = p.sub(b.xy).div(s), c = b.zw.sub(p).div(s); return smoothstep(0, 0.1, a.x.min(a.y).min(c.x).min(c.y).mul(2)); };
    const round = (d) => vec2(atan(d.y, d.x).div(2 * PI).add(0.5), acos(d.z.clamp(-1, 1)).div(PI));
    const height = Fn(([P, up]) => {
      const q = round(K.globe.mul(up)), h = read(T.earthH, null, q.mul(vec2(2048, 1024)).sub(0.5), 2048, 1024, true).max(0).toVar();
      for (let s = 0; s < SLOTS; s++) {
        const p = K.into.element(s).mul(vec4(P, 1)).xyz.toVar(), here = K.here.element(s), near = p.y.greaterThan(-2.5e6);
        HALF.forEach((half, i) => { const w = edge(p.xz, vec4(-half, -half, half, half)).mul(i ? here.y : here.x).toVar(); If(near.and(w.greaterThan(0)), () => { h.assign(mix(h, read(T.boxH, int(2 * s + i), p.xz.div(2 * half).add(0.5).mul(1023), 1024, 1024).max(0), w)); }); });
        const w = edge(p.xz, K.wide.element(s)).mul(here.z).toVar(); If(near.and(w.greaterThan(0)), () => { const b = K.wide.element(s); h.assign(mix(h, read(T.wideH, int(s), p.xz.sub(b.xy).div(b.zw.sub(b.xy)).mul(511), 512, 512), w)); });
        const f = edge(p.xz, K.fine.element(s)).mul(here.w).toVar(); If(near.and(f.greaterThan(0)), () => { const b = K.fine.element(s); const q = p.xz.sub(b.xy).div(b.zw.sub(b.xy)).toVar(), Y = K.year.element(s), l = texture(T.land, q.mul(2047 / 2048).add(0.5 / 2048)).depth(int(s)).level(0).toVar(), since = l.z.mul(255).mul(Y.y).add(Y.x).sub(10), first = l.w.mul(255).sub(128).div(2); h.assign(mix(h, read(T.fineH, int(s), q.mul(1023), 1024, 1024).mul(select(l.w.lessThan(0.002), float(1), smoothstep(-4, 13, first)).max(smoothstep(since.sub(3), since.add(1.5), u.when))), f)); });
      }
      return h;
    });
    const m = new THREE.MeshStandardNodeMaterial(), slope = property('vec3', 'gUp'), rough = property('float', 'gRough'), day = property('float', 'gDay');
    const point = (ring) => Fn(() => {
      const c = attribute('position', 'vec3').xz, r = K.rings.element(ring).toVar(), s = r.x, a = max(c.x.abs(), c.y.abs()).div(N / 2), k = smoothstep(0.72, 0.94, a), q = c.sub(c.mul(0.5).fract().mul(2).mul(k)).mul(s).sub(r.yz).toVar();
      const rho = q.length().max(1e-3).min(PI * EARTH * 0.999).toVar(), th = rho.div(EARTH), d = q.normalize().toVar(), S = sin(th).toVar(), up = vec3(d.x.mul(S), cos(th), d.y.mul(S)).toVar(), P = vec3(d.x.mul(S).mul(EARTH), sin(th.mul(0.5)).pow(2).mul(-2 * EARTH), d.y.mul(S).mul(EARTH)).toVar();
      const at = P.add(up.mul(height(P, up))).toVar(); vP.assign(P); vUp.assign(up); vAt.assign(at); return at;
    })();
    m.colorNode = Fn(() => {
      const P = vP.toVar(), up = vUp.normalize().toVar(), far = fwidth(vAt).length().mul(0.62).toVar(), d = K.globe.mul(up).toVar();
      // the whole Earth. Its step in the picture is told apart from the seam where east meets west
      const q = round(d).toVar(), lod = far.div(9780).max(1).log2(), c0 = texture(T.earth, q).level(lod).toVar(), s0 = texture(T.earthS, q).level(lod.sub(1).max(0)).toVar();
      const lin = (c) => c.mul(c).mul(c.mul(0.2).add(0.8)); // the picture's own steps of light, near enough
      const colour = lin(c0.xyz).toVar(), wetOf = (a, map) => { const e = far.div(map).mul(0.05).clamp(0.012, 0.35); return smoothstep(e, e.negate(), a.sub(0.502)); }, wet = wetOf(c0.w, 9780).toVar();
      const E = normalize(vec3(d.y.negate(), d.x, 0.0001)), Sx = s0.xy.sub(0.502).mul(2).toVar(), G = K.globe.transpose(), more = mix(1, 1.6, smoothstep(300, 9000, far)), n = up.sub(G.mul(E).mul(Sx.x.mul(more))).sub(G.mul(cross(E, d)).mul(Sx.y.mul(more))).toVar();
      const inTown = float(0).toVar();
      /** How far inside the shore a spot is at the present date, in metres: today's shore, before that the edge of what had been filled in, and never less than the first shore of all. */
      const shoreOf = (l, uv, s, G2, Y, size) => { const step = 1 / 2048, z = (a, b) => texture(T.land, uv.add(vec2(a, b))).depth(int(s)).grad(...G2).z, quick = vec2(z(step, 0).sub(l.z).div(size.x), z(0, step).sub(l.z).div(size.y)).length().mul(2047 * 255).mul(Y.y), since = l.z.mul(255).mul(Y.y).add(Y.x).sub(10); return l.x.mul(255).sub(128).div(2).min(u.when.sub(since).div(max(quick, 0.04))).max(l.w.mul(255).sub(128).div(2)).toVar(); };
      for (let s = 0; s < SLOTS; s++) {
        const M = K.into.element(s), p = M.mul(vec4(P, 1)).xyz.toVar(), here = K.here.element(s), near = p.y.greaterThan(-2.5e6), gx = dFdx(p.xz).toVar(), gz = dFdy(p.xz).toVar(), ax = vec3(M.element(0).x, M.element(1).x, M.element(2).x), az = vec3(M.element(0).z, M.element(1).z, M.element(2).z);
        const lean = (t, layer, uv, size, k) => { const v = texture(t, uv).depth(layer).grad(gx.div(size), gz.div(size)).xy.sub(0.502).mul(2).mul(k).toVar(); return up.sub(ax.mul(v.x)).sub(az.mul(v.y)); };
        HALF.forEach((half, i) => {
          const w = edge(p.xz, vec4(-half, -half, half, half)).mul(i ? here.y : here.x).toVar(), map = (2 * half) / 1023, uv = p.xz.div(2 * half).add(0.5).mul(1023 / 1024).add(0.5 / 1024);
          If(near.and(w.greaterThan(0.001)), () => { const c = texture(T.box, uv).depth(int(2 * s + i)).grad(gx.div(2 * half), gz.div(2 * half)).toVar(); colour.assign(mix(colour, lin(c.xyz), w)); wet.assign(mix(wet, wetOf(c.w, map), w)); n.assign(mix(n, lean(T.boxS, int(2 * s + i), uv, 2 * half, i ? 0.75 : 0.95), w)); });
        });
        // a place's own land: what lies there follows from the date
        for (const name of ['wide', 'fine']) {
          const b = K[name].element(s), size = b.zw.sub(b.xy).toVar(), w = edge(p.xz, b).mul(name === 'wide' ? here.z : here.w).toVar(), step = size.x.div(1023), n0 = name === 'wide' ? 1024 : 1024;
          If(near.and(w.greaterThan(0.001)), () => {
            const uv = p.xz.sub(b.xy).div(size).toVar(), at = (k) => uv.mul((k - 1) / k).add(0.5 / k), G2 = [gx.div(size), gz.div(size)], y = texture(T[name], at(n0)).depth(int(s)).grad(...G2).toVar(), Y = K.year.element(s), years = y.xyz.mul(255).mul(Y.y).add(Y.x).toVar();
            const l = name === 'fine' ? texture(T.land, at(2048)).depth(int(s)).grad(...G2).toVar() : null, sd = l ? shoreOf(l, at(2048), s, G2, Y, size) : y.w.mul(255).sub(128).mul(4), street = l ? l.y.mul(255).sub(64).div(5) : float(99);
            const ground = landFn(p.xz, u.when, years.x, years.y, years.z, street, far, sd, Y.z).mul(mix(vec3(1), vec3(1.3, 1.1, 0.82), Y.z.mul(smoothstep(4, 40, far).mul(0.4).oneMinus()))).toVar(), town = smoothstep(years.x.sub(3), years.x.add(5), u.when).mul(smoothstep(years.z.sub(2), years.z.add(6), u.when).oneMinus()).toVar();
            // from afar fields and woods look as they do in the picture of the Earth, and only the town stands out
            const seen = smoothstep(260, 40, far).toVar(); colour.assign(mix(colour, mix(ground, mix(colour, ground, seen), town.oneMinus()), w)); wet.assign(mix(wet, smoothstep(far.mul(0.5).add(0.3), far.mul(-0.5).sub(0.3), sd), w.mul(l ? 1 : smoothstep(400, 120, far)))); inTown.assign(mix(inTown, town, w));
            n.assign(mix(n, lean(T[name + 'S'], int(s), at(name === 'wide' ? 512 : 1024), size, 0.5), w));
          });
        }
        // water close by: two trains of small waves
        If(near.and(wet.greaterThan(0)).and(far.lessThan(70)).and(here.z.greaterThan(0)).and(edge(p.xz, K.wide.element(s)).greaterThan(0)), () => {
          const t = u.now, w1 = soft2(p.xz.mul(0.045).add(vec2(t.mul(0.09), t.mul(0.05)))), w2 = soft2(p.xz.mul(0.21).add(vec2(t.mul(-0.2), t.mul(0.13)))), near1 = smoothstep(60, 6, far), calm = smoothstep(2, 60, far).oneMinus(), v = w1.mul(0.035).mul(near1).add(w2.mul(0.06).mul(calm)).toVar();
          n.assign(mix(n, up.add(ax.mul(v.x)).add(az.mul(v.y)), wet)); colour.assign(mix(colour, mix(vec3(0.016, 0.045, 0.055), colour, smoothstep(30, 70, far)), wet));
        }).Else(() => { n.assign(mix(n, up, wet)); });
      }
      rough.assign(mix(float(0.95), mix(float(0.17), float(0.5), smoothstep(5, 3000, far)), wet));
      // clouds, seen only from high up: one comes down through them
      const shade = float(0).toVar(), white = float(0).toVar(); If(K.clouds.greaterThan(0.001), () => { white.assign(cloudFn(d, u.now).mul(K.clouds)); shade.assign(cloudFn(normalize(d.add(K.globe.mul(u.sun).mul(0.0035))), u.now).mul(K.clouds)); });
      colour.mulAssign(shade.mul(0.55).oneMinus()); colour.assign(mix(colour, vec3(0.86, 0.88, 0.92), white)); rough.assign(mix(rough, float(1), white)); n.assign(mix(n, up, white.mul(0.85)));
      slope.assign(normalize(n)); day.assign(smoothstep(-0.12, 0.25, up.dot(u.sun))); return vec4(colour, 1);
    })();
    m.roughnessNode = rough; m.metalnessNode = float(0); m.normalNode = transformNormalToView(slope).normalize(); m.aoNode = day;
    const group = new THREE.Group();
    const grid = (hole) => { const at = new Float32Array((N + 1) ** 2 * 3), ix = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { at.set([i - N / 2, 0, j - N / 2], (j * (N + 1) + i) * 3); if (i < N && j < N && !(hole && i >= N / 4 + 2 && i < (3 * N) / 4 - 2 && j >= N / 4 + 2 && j < (3 * N) / 4 - 2)) { const k = j * (N + 1) + i; ix.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2); } } return [at, ix]; };
    for (const hole of [false, true]) {
      const [at, ix] = grid(hole), g = hole ? new THREE.InstancedBufferGeometry() : new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1)); if (hole) g.instanceCount = 1;
      const M = m.clone(); for (const k of ['colorNode', 'roughnessNode', 'metalnessNode', 'normalNode', 'aoNode']) M[k] = m[k]; M.positionNode = point(hole ? instanceIndex.add(1) : int(0)); const o = new THREE.Mesh(g, M); o.frustumCulled = false; o.receiveShadow = true; group.add(o);
    }
    return group;
  }
}
