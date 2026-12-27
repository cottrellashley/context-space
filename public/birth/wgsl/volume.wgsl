// The disc as a volume in polar columns: ln r, angle, and height counted in thicknesses of the disc.
@group(1) @binding(0) var map: texture_2d<f32>;
@group(1) @binding(1) var noise: texture_3d<f32>;
@group(1) @binding(2) var outVol: texture_storage_3d<rgba16float, write>;

fn eddies(r: f32, phi: f32, zh: f32) -> array<vec4f, 2> {
  let o = octave(r); var a = vec4f(0.0); var b = vec4f(0.0); var ww = 0.0;
  for (var j = 0; j < 2; j++) {
    let wj = select(1.0 - o.y, o.y, j == 1); if (wj <= 0.0) { continue; }
    for (var h = 0; h < SETS; h++) {
      let e = eddy(r, phi, i32(o.x) + j, h); let w = wj * e.w; if (w <= 0.0) { continue; }
      let q = vec3f(log(r) * 1.7 + e.seed, e.turn / TAU * 3.0, zh * 0.09 + e.seed * 3.7);
      let u = textureSampleLevel(noise, rep, q, 0.0);
      let v = textureSampleLevel(noise, rep, vec3f(q.x * 3.1 + u.y * 0.03, e.turn / TAU * 7.0 + u.z * 0.03, zh * 0.24 + e.seed), 0.0);
      a += u * w; b += v * w; ww += w * w;
    }
  }
  let n = 1.0 / sqrt(max(ww, 1e-4)); return array<vec4f, 2>(a * n, b * n);
}
@compute @workgroup_size(8, 8, 1) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = vec3f(textureDimensions(outVol)); let uv = (vec3f(id) + 0.5) / n;
  let r = exp(mix(S.volume.x, S.volume.y, uv.x)); let phi = uv.y * TAU; let zh = uv.z * TOP;
  let m = textureSampleLevel(map, pol, vec2f(uv.y, uv.x), 0.0);
  let e = eddies(r, phi, zh); let u = e[0]; let v = e[1];
  let hs = clamp(1.0 + 0.62 * u.x + 0.30 * u.y + 0.12 * v.x, 0.35, 2.0);       // the surface rolls
  let x = zh / hs; let body = exp(-0.5 * x * x) / (2.5066 * hs * m.z * r);
  let tex = exp(S.shape.x * (0.55 * u.y + 0.9 * v.x + 0.8 * v.y + 0.5 * v.z) - 0.22 * S.shape.x);
  let haze = S.shape.y * exp(-zh * 0.7) / (m.z * r) * exp(2.0 * u.x + 2.6 * v.x + 1.2 * v.y);      // thin gas rising off the surface
  textureStore(outVol, id, vec4f(log2(m.x * (body * tex + haze) * S.volume.w + 1e-9), m.z, m.x, m.w));     // as a logarithm, so that a bell curve stays smooth between the layers
}
