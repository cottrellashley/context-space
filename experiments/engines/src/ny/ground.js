// The land and the water. What lies on a spot follows from the date: wood until it was cut, then fields, then the town and its
// streets. The maps say in which year each came, so a date is only a number here as well.
import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, float, Fn, fwidth, mix, normalWorld, positionWorld, select, smoothstep, texture, transformNormalToView, varying, vec2, vec3, vec4, wgslFn } from 'three/tsl';

export const FINE = [-4200, -19200, 9000, 4000], WIDE = [-40000, -40000, 40000, 40000], EARTH = 6371000;
export const noiseFn = wgslFn(`
fn soft(p: vec2f) -> f32 {
  let i = floor(p); let f = fract(p); let u = f * f * (3.0 - 2.0 * f);
  let h = vec4f(i.x + i.y * 57.0, i.x + 1.0 + i.y * 57.0, i.x + (i.y + 1.0) * 57.0, i.x + 1.0 + (i.y + 1.0) * 57.0);
  let r = fract(sin(h * 0.137 + vec4f(1.7)) * 43758.5453);
  return mix(mix(r.x, r.y, u.x), mix(r.z, r.w, u.x), u.y);
}`);
const hashFn = wgslFn(`fn cell(p: vec2f) -> f32 { let q = fract(p * vec2f(0.1031, 0.1130)); let r = q + dot(q, q.yx + 33.33); return fract((r.x + r.y) * r.x); }`);
/** Fields: no two of one shape, as they grew over the years. Gives three numbers of a field's own, and how far its border is, in parts of its width. */
const plotsFn = wgslFn(`
fn plots(p: vec2f) -> vec4f {
  let n = floor(p); let f = p - n; var near = 9.0; var at = vec2f(0.0); var to = vec2f(0.0); var edge = 9.0;
  for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) { let g = vec2f(f32(i), f32(j)); let r = g + 0.12 + 0.76 * vec2f(cell(n + g + 3.0), cell(n + g + 47.0)) - f; let d = dot(r, r); if (d < near) { near = d; at = g; to = r; } } }
  for (var j = -1; j <= 1; j++) { for (var i = -1; i <= 1; i++) { let g = at + vec2f(f32(i), f32(j)); let r = g + 0.12 + 0.76 * vec2f(cell(n + g + 3.0), cell(n + g + 47.0)) - f; let d = r - to; if (dot(d, d) > 1e-5) { edge = min(edge, dot(0.5 * (to + r), normalize(d))); } } }
  let id = n + at; return vec4f(cell(id + 11.0), cell(id + 71.0), cell(id + 131.0), edge);
}`, [hashFn]);
/** What the ground looks like at a spot and a date. `far` is how wide a spot of the picture is there, in metres. */
export const landFn = wgslFn(`
fn land(p: vec2f, when: f32, town: f32, cut: f32, park: f32, street: f32, far: f32, shore: f32, dry: f32) -> vec3f {
  let blur = smoothstep(3.0, 30.0, far); let n1 = soft(p * 0.11); let n2 = soft(p * 0.021 + 7.0); let n3 = soft(p * 0.0035 + 3.0);
  // wood, from above: crowns in light and shade
  var wood = mix(vec3f(0.035, 0.06, 0.018), vec3f(0.085, 0.12, 0.035), n1 * (1.0 - blur * 0.6) + 0.3 * blur) * (0.75 + 0.5 * n2) ; wood = mix(wood, vec3f(0.1, 0.11, 0.035), 0.35 * n3);
  // fields along the lie of the land: grass above all, then hay, grain, ploughed earth and orchards, with trees along their borders
  var field = vec3f(0.14, 0.165, 0.06);
  if (when > cut - 7.0 && when < town + 5.0 && when < park + 6.0) {
    let a = vec2f(p.x * 0.8746 + p.y * 0.4848, p.x * 0.4848 - p.y * 0.8746); let size = vec2f(118.0, 176.0); let q = plots(a / size + vec2f(0.5 * n3, 0.3 * n2)); let h = q.x;
    let row = a.x * cos(q.y * 3.14) + a.y * sin(q.y * 3.14); let across = a.y * cos(q.y * 3.14) - a.x * sin(q.y * 3.14); let close = 1.0 - smoothstep(0.25, 1.1, far);
    let grass = mix(vec3f(0.115, 0.15, 0.048), vec3f(0.175, 0.185, 0.078), 0.6 * n2 + 0.4 * n1);
    let hay = vec3f(0.255, 0.235, 0.105); let grain = vec3f(0.33, 0.272, 0.125); let earth = vec3f(0.19, 0.142, 0.092);
    field = select(select(select(grass, hay, h > 0.46), grain, h > 0.68), earth, h > 0.86) * (0.86 + 0.24 * q.z + 0.12 * n1);
    field *= 1.0 + close * select(0.05, 0.16, h > 0.68) * sin(row * 6.2832 / select(2.4, 1.1, h > 0.68));
    if (h > 0.34 && h <= 0.46) { let o = fract(vec2f(row, across) / 8.5) - 0.5; field = mix(grass, vec3f(0.05, 0.08, 0.026), mix(0.36, 1.0 - smoothstep(0.24, 0.34, length(o) + 0.1 * n1), 1.0 - smoothstep(2.0, 6.0, far))); }
    let border = q.w * 140.0; let thick = 1.0 + 5.0 * smoothstep(0.35, 0.8, soft(p * 0.045 + 13.0)); let hedge = (1.0 - smoothstep(thick - 0.5 * far, thick + 0.5 * far + 0.6, border)) * min(1.0, 2.6 * thick / max(far, 0.1));
    field = mix(field, vec3f(0.052, 0.078, 0.027) * (0.8 + 0.4 * n1), clamp(hedge, 0.0, 1.0) * 0.85);
    let left = mix(0.4, 0.68, smoothstep(cut - 5.0, cut + 80.0, when)); field = mix(field, wood, smoothstep(left, left + 0.06, soft(p * 0.0024 + 31.0) * 0.8 + 0.2 * n2));
  }
  // the town: earth and yards at first, stone and asphalt later
  let old = clamp((when - 1840.0) / 90.0, 0.0, 1.0);
  var yard = mix(vec3f(0.24, 0.19, 0.13), vec3f(0.2, 0.19, 0.175), old) * (0.8 + 0.4 * n1);
  var road = mix(vec3f(0.3, 0.25, 0.185), vec3f(0.075, 0.075, 0.078), smoothstep(1850.0, 1925.0, when)) * (0.9 + 0.2 * n1);
  let walk = mix(vec3f(0.33, 0.28, 0.21), vec3f(0.36, 0.35, 0.33), old);
  let s = max(far, 0.4); let on = 1.0 - smoothstep(-s * 0.5, s * 0.5, street); let by = (1.0 - smoothstep(4.4 - s * 0.5, 4.4 + s * 0.5, street)) * (1.0 - on);
  yard = mix(mix(yard, walk, by), road, on);
  // from afar a town is its roofs: tiles in Rome, wood and brick and tar in New York, and concrete later
  let roofs = mix(mix(mix(vec3f(0.15, 0.105, 0.075), vec3f(0.12, 0.085, 0.07), old), vec3f(0.17, 0.16, 0.15), smoothstep(1915.0, 1965.0, when)), vec3f(0.2, 0.105, 0.065), dry) * (0.75 + 0.5 * soft(p * 0.013 + 5.0)); yard = mix(yard, roofs, 0.68 * smoothstep(3.0, 26.0, far));
  let green = mix(vec3f(0.1, 0.145, 0.04), vec3f(0.17, 0.2, 0.07), n2) * (0.85 + 0.3 * n1);
  var c = mix(wood, field, smoothstep(cut - 7.0, cut + 7.0, when));
  c = mix(c, yard, smoothstep(town - 3.0, town + 5.0, when));
  c = mix(c, green, smoothstep(park - 2.0, park + 6.0, when));
  let beach = (1.0 - smoothstep(4.0, 22.0, shore + 12.0 * (n2 - 0.5))) * (1.0 - smoothstep(town - 3.0, town + 5.0, when)); c = mix(c, vec3f(0.33, 0.29, 0.2), beach * 0.8);
  return c;
}`, [noiseFn, plotsFn]);

const picture = async (f, linear = true) => { const b = await createImageBitmap(await (await fetch(f)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); const t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; };
const numbers = async (f) => new Uint16Array(await (await fetch(f)).arrayBuffer());

export async function ground(u, folder = './ny/') {
  const [fine, wide, sf, sw, yf, yw, st] = await Promise.all([numbers(folder + 'heights-fine.bin'), numbers(folder + 'heights-wide.bin'), picture(folder + 'shore-fine.png'), picture(folder + 'shore-wide.png'), picture(folder + 'years-fine.png'), picture(folder + 'years-wide.png'), picture(folder + 'streets.png')]);
  const NF = [661, 1161], NW = [501, 501];
  const read = (g, box, [w, h], x, z) => { const a = Math.min(w - 1.001, Math.max(0, ((x - box[0]) / (box[2] - box[0])) * (w - 1))), b = Math.min(h - 1.001, Math.max(0, ((z - box[1]) / (box[3] - box[1])) * (h - 1))), i = Math.floor(a), j = Math.floor(b), p = a - i, q = b - j, o = j * w + i; return (g[o] * (1 - p) * (1 - q) + g[o + 1] * p * (1 - q) + g[o + w] * (1 - p) * q + g[o + w + 1] * p * q) * 0.02; };
  const drop = (x, z) => (x * x + z * z) / (2 * EARTH);
  /** The height of the ground on the round Earth, seen from the middle of the map. */
  const height = (x, z) => (x > FINE[0] && x < FINE[2] && z > FINE[1] && z < FINE[3] ? read(fine, FINE, NF, x, z) : read(wide, WIDE, NW, x, z)) - drop(x, z);
  const patch = (g, box, [w, h], step, sink, hole) => {
    const n = Math.floor((w - 1) / step) + 1, m = Math.floor((h - 1) / step) + 1, at = new Float32Array(n * m * 3), up = new Float32Array(n * m * 3), ix = [], dx = ((box[2] - box[0]) / (w - 1)) * step, dz = ((box[3] - box[1]) / (h - 1)) * step;
    const y = (i, j) => g[Math.min(h - 1, Math.max(0, j * step)) * w + Math.min(w - 1, Math.max(0, i * step))] * 0.02;
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
      const x = box[0] + i * dx, z = box[1] + j * dz, o = (j * n + i) * 3; at.set([x, y(i, j) - drop(x, z) - sink, z], o);
      const a = y(i - 1, j) - y(i + 1, j), b = y(i, j - 1) - y(i, j + 1), l = Math.hypot(a, 2 * dx, b); up.set([a / l, (2 * dx) / l, b / l], o);
      if (i < n - 1 && j < m - 1 && !(hole && x > hole[0] && x + dx < hole[2] && z > hole[1] && z + dz < hole[3])) { const k = j * n + i; ix.push(k, k + n, k + 1, k + 1, k + n, k + n + 1); }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(at, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(up, 3)); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1)); return geo;
  };
  const material = (box, shore, years, keep, streets) => {
    const m = new THREE.MeshStandardNodeMaterial(), p = varying(attribute('position', 'vec3')), spot = p.xz.sub(vec2(box[0], box[1])).div(vec2(box[2] - box[0], box[3] - box[1]));
    const sd = texture(shore, spot).x.mul(255).sub(128).div(keep).toVar(), y = texture(years, spot).xyz.mul(510).add(1600).toVar(), far = fwidth(p.xz).length().mul(0.7).toVar();
    const street = streets ? texture(streets, spot).x.mul(255).sub(64).div(5) : float(99);
    const wet = smoothstep(far.mul(0.5).add(0.3), far.mul(-0.5).sub(0.3), sd).toVar();
    // water: two trains of small waves, calmer from afar
    const calm = smoothstep(2, 60, far).oneMinus(), t = u.now, w1 = soft2(p.xz.mul(0.045).add(vec2(t.mul(0.09), t.mul(0.05)))), w2 = soft2(p.xz.mul(0.21).add(vec2(t.mul(-0.2), t.mul(0.13))));
    const near1 = smoothstep(60, 6, far), wave = vec3(w1.x.mul(0.035).mul(near1).add(w2.x.mul(0.06).mul(calm)), 1, w1.y.mul(0.035).mul(near1).add(w2.y.mul(0.06).mul(calm))).normalize();
    const c = landFn(p.xz, u.when, y.x, y.y, y.z, street, far, sd, float(0)), sea = mix(vec3(0.012, 0.036, 0.045), vec3(0.03, 0.062, 0.058), smoothstep(-60, 0, sd));
    m.colorNode = vec4(mix(c, sea, wet), 1); m.roughnessNode = mix(float(0.95), float(0.16).add(calm.oneMinus().mul(0.14)), wet); m.metalnessNode = float(0);
    m.normalNode = transformNormalToView(mix(varying(attribute('normal', 'vec3')), wave, wet)).normalize(); return m;
  };
  const soft2 = wgslFn(`fn soft2(p: vec2f) -> vec2f { let e = 0.35; let a = soft(p); return vec2f(a - soft(p + vec2f(e, 0.0)), a - soft(p + vec2f(0.0, e))) / e * 1.6; }`, [noiseFn]);
  const a = new THREE.Mesh(patch(fine, FINE, NF, 2, 0), material(FINE, sf, yf, 2, st)), b = new THREE.Mesh(patch(wide, WIDE, NW, 1, 0.4, [FINE[0] + 60, FINE[1] + 60, FINE[2] - 60, FINE[3] - 60]), material(WIDE, sw, yw, 0.25));
  for (const o of [a, b]) { o.receiveShadow = true; o.frustumCulled = false; }
  return { meshes: [a, b], height, textures: { sf, sw, yf, yw } };
}
