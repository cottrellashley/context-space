// The disc from above at this date: how much dust stands over each spot, how thick the disc is, and how the eddies lie.
// Each planet's mark on the disc was worked out beforehand by the hydrodynamics in content/assets/solar-birth-disc/bake/disc.cpp.
@group(1) @binding(0) var wakes: texture_2d_array<f32>;      // gas and pebbles against the undisturbed disc, as log10; one layer per mass
@group(1) @binding(1) var noise: texture_3d<f32>;
@group(1) @binding(3) var<storage, read> mean: array<vec2f>;   // the same, averaged all the way round
@group(1) @binding(2) var outMap: texture_storage_2d<rgba16float, write>;

const WAKE_IN = -1.2729657;                                  // ln 0.28
const WAKE_N = 456u;
const WAKE_LEN = 2.7990218;                                  // ln (4.6 / 0.28)

fn wake(p: Planet, r: f32, phi: f32) -> vec2f {
  let x = (log(r / p.r) - WAKE_IN) / WAKE_LEN; if (x <= 0.0 || x >= 1.0 || p.stage <= 0.0) { return vec2f(0.0); }
  let uv = vec2f((phi - p.phase) / TAU, x); let s = clamp(p.stage, 0.0, 3.0); let k = i32(floor(s)); let f = fract(s);
  // while the planet goes a good part of the way round in one picture, its mark is spread along the arc it goes
  let all = smoothstep(0.15, 0.5, p.arc); let taps = select(select(1, 8, p.arc > 0.003), 0, all >= 1.0);
  var a = vec2f(0.0); var b = vec2f(0.0);
  for (var i = 0; i < taps; i++) {
    let q = uv - vec2f(((f32(i) + 0.5) / f32(taps) - 0.5) * p.arc, 0.0);
    if (k > 0) { a += textureSampleLevel(wakes, pol, q, k - 1, 0.0).rg; } if (k < 3) { b += textureSampleLevel(wakes, pol, q, k, 0.0).rg; }
  }
  let n = f32(max(taps, 1)); a /= n; b /= n;
  if (all > 0.0) { let g = x * f32(WAKE_N) - 0.5; let j = u32(clamp(g, 0.0, f32(WAKE_N) - 2.0)); let t = clamp(g - f32(j), 0.0, 1.0);
    if (k > 0) { let o = u32(k - 1) * WAKE_N + j; a = mix(a, mix(mean[o], mean[o + 1u], t), all); } if (k < 3) { let o = u32(k) * WAKE_N + j; b = mix(b, mix(mean[o], mean[o + 1u], t), all); } }
  if (k >= 3) { b = a; }
  return mix(a, b, f) * smoothstep(0.0, 0.12, x) * smoothstep(1.0, 0.85, x);
}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = vec2f(textureDimensions(outMap)); let uv = (vec2f(id.xy) + 0.5) / n;
  let phi = uv.x * TAU; let lr = mix(S.volume.x, S.volume.y, uv.y); let r = exp(lr);
  var w = vec2f(0.0);
  for (var i = 0; i < 5; i++) { w += wake(S.planets[i], r, phi); }
  let inner = smoothstep(S.edge.x * (1.0 - S.edge.z), S.edge.x * (1.0 + S.edge.z), r);
  let outer = exp(-pow(r / S.edge.y, 2.2));
  let base = inner * outer / r;                              // surface density falls as 1/r; the finest dust, which hides the most, falls more slowly
  // fine dust goes with the gas, and thins where pebbles have swept it up; pebbles gather in the rings
  let fine = S.disc.x * base * pow(max(r, 0.5) / 5.4, 0.45) * pow(10.0, clamp(w.x * 1.15 + 0.25 * min(w.y, 0.0), -3.0, 1.2));
  let peb = S.disc.y * base * pow(10.0, clamp(w.y, -3.0, 1.6));
  let h = S.disc.z * pow(r, S.disc.w) * pow(10.0, clamp(w.x, -1.0, 1.0) * 0.08);
  textureStore(outMap, id.xy, vec4f(fine, peb, h, w.x));
}
