// The disc as a volume in polar columns: ln r, angle and z/r. Written afresh for each picture from the map and the eddies.
@group(1) @binding(0) var map: texture_2d<f32>;
@group(1) @binding(1) var noise: texture_3d<f32>;
@group(1) @binding(2) var outVol: texture_storage_3d<rgba16float, write>;

// Eddies are carried round by the gas and pulled out into trailing streaks, faster near the Sun. Each lives for less than one
// turn and then gives way to another. Two sets take turns, so nothing is seen to begin or end. An octave of radius shares a clock.
fn eddies(r: f32, phi: f32, zh: f32) -> vec4f {
  let o = clamp(log2(r) + 4.0, 0.0, 10.99); let k = i32(floor(o)); let f = smoothstep(0.25, 0.75, fract(o));
  let om = TAU * pow(r, -1.5);
  var sum = vec4f(0.0); var ww = 0.0;
  for (var j = 0; j < 2; j++) {
    let c = S.rings[k + j]; let wj = select(1.0 - f, f, j == 1);
    if (wj <= 0.0) { continue; }
    for (var h = 0; h < 2; h++) {
      let age = select(c.x, c.y, h == 1); let life = 0.62 * pow(2.0, 1.5 * (f32(k + j) - 4.0));     // years: 0.62 of a turn
      let w = wj * (1.0 - abs(2.0 * age - 1.0)); if (w <= 0.0) { continue; }
      let turn = phi - om * (age + 0.35) * life; let seed = select(c.z, c.w, h == 1);
      let q = vec3f(log(r) * 1.35 + seed, turn / TAU * 5.0, zh * 0.10 + seed * 3.7);
      let a = textureSampleLevel(noise, rep, q, 0.0);
      let b = textureSampleLevel(noise, rep, q * vec3f(2.7, 3.0, 2.3) + a.yzx * 0.05 + 0.37, 0.0);
      sum += vec4f(a.x, a.y, b.x, b.y) * w; ww += w * w;
    }
  }
  return sum / sqrt(max(ww, 1e-4));
}
@compute @workgroup_size(8, 8, 1) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = vec3f(textureDimensions(outVol)); let uv = (vec3f(id) + vec3f(0.5, 0.5, 0.5)) / n;
  let lr = mix(S.volume.x, S.volume.y, uv.x); let r = exp(lr); let phi = uv.y * TAU; let zr = uv.z * S.volume.z;
  let m = textureSampleLevel(map, pol, vec2f(uv.y, uv.x), 0.0);
  let zh = zr / m.z;
  let e = eddies(r, phi, zh);
  let lift = 1.0 + 0.42 * e.x + 0.20 * e.y;                  // the surface rolls
  let hs = m.z * clamp(lift, 0.45, 1.8);
  let x = zr / hs; let body = exp(-0.5 * x * x) / (2.5066 * hs * r);
  let tex = exp(2.1 * e.z + 1.5 * e.w + 0.9 * e.y - 0.25);
  let haze = 0.0035 * exp(-zh * 0.55) / (hs * r) * exp(1.6 * e.x + 2.2 * e.z);     // thin gas rising off the surface
  let fine = m.x * (body * mix(1.0, tex, 0.88) + haze);
  let hp = m.z * 0.16; let y = zr / hp;                      // pebbles have sunk to the middle
  let peb = m.y * exp(-0.5 * y * y) / (2.5066 * hp * r) * exp(1.2 * e.w);
  textureStore(outVol, id, vec4f((fine + peb * 0.35) * S.volume.w, peb * S.volume.w, m.z, e.w));
}
