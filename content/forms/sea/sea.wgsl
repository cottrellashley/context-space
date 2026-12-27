// The face of the sea and what is under it.

struct Swell { shift: vec3f }

/// How far the water stands from where it would lie still, for a net whose corners are `step` metres apart.
fn sea_shift(q: vec2f, step: f32, calm: f32) -> vec3f {
  var s = vec3f(0.0);
  for (var i = 0; i < 3; i++) {
    let level = max(log2(max(step, 1e-3) * 256.0 / PATCH[i]), 0.0); if (level > 6.0) { continue; }
    s += textureSampleLevel(waves_map, smooth_round, q / PATCH[i], i, level).xyz;
  }
  return s * calm;
}

struct Face { slope: vec2f, rough: f32, tight: f32 }

/// The slope of the water within a pixel, and how much finer slopes than a pixel differ among themselves.
fn sea_face(q: vec2f, dx: vec2f, dy: vec2f, calm: f32) -> Face {
  var f = Face(vec2f(0.0), F.steep.w, 1.0); let size_ = sqrt(max(dot(dx, dx), dot(dy, dy)));
  for (var i = 0; i < 3; i++) {
    let w = PATCH[i]; let fade = eased(w * 0.6, w * 0.08, size_); var here = vec4f(0.0, 0.0, 0.0, 1.0);
    if (fade > 0.0) { here = textureSampleGrad(waves_map, smooth_round, q / w, i + 3, dx / w, dy / w); }
    f.slope += here.xy * fade; f.rough += max(mix(F.steep[i], here.z - dot(here.xy, here.xy), fade), 0.0); f.tight += (here.w - 1.0) * fade;
  }
  // wind comes in gusts. Where it is weak the water is smooth, which draws the long streaks seen from a hill
  let gust = noise(vec3f(q.x * 0.0011 + q.y * 0.0004, q.y * 0.00035 - q.x * 0.0002, 1.7)) + 0.6 * noise(vec3f(q.x * 0.0063 + q.y * 0.002, q.y * 0.0021 - q.x * 0.001, 4.1)) * eased(1500.0, 200.0, size_);
  let blow = clamp(1.0 + 0.75 * gust * eased(60000.0, 6000.0, size_), 0.35, 1.7) * calm;
  f.slope *= sqrt(blow); f.rough = max(f.rough * blow, 2e-5);
  return f;
}

/// How much light water throws back at its face: seen from this side, averaged over waves that are too small to see.
fn sea_mirror(facing: f32, rough: f32) -> f32 {
  let s = sqrt(rough); let c = clamp(1.0 - facing, 0.0, 1.0);
  return 0.02 + 0.98 * pow(c, 5.0 * exp(-2.69 * s)) / (1.0 + 22.7 * pow(s, 1.5));
}

/// What clear sea water takes from each colour in a metre. Red goes first, which is why shallow water is green and deep
/// water is blue.
const SEA_TAKES = vec3f(0.34, 0.062, 0.036);
/// What deep water sends back of the light that falls on it.
const SEA_DEEP = vec3f(0.0006, 0.0085, 0.034);

/// The bright net that waves throw on the floor of shallow water. 1 on average.
fn caustic(q: vec2f, deep: f32) -> f32 {
  if (deep <= 0.0 || deep > 14.0) { return 1.0; }
  var lap = 0.0;
  for (var i = 1; i < 3; i++) {
    let w = PATCH[i]; let e = w / 256.0 * select(1.0, 2.0, i == 2) * (1.0 + deep * 0.12); let l = log2(e * 256.0 / w);
    lap += (textureSampleLevel(waves_map, smooth_round, (q + vec2f(e, 0.0)) / w, i + 3, l).x - textureSampleLevel(waves_map, smooth_round, (q - vec2f(e, 0.0)) / w, i + 3, l).x
      + textureSampleLevel(waves_map, smooth_round, (q + vec2f(0.0, e)) / w, i + 3, l).y - textureSampleLevel(waves_map, smooth_round, (q - vec2f(0.0, e)) / w, i + 3, l).y) / (2.0 * e);
  }
  let near = min(deep, 4.0); let c = 1.0 / max(abs(1.0 + 0.25 * near * lap), 0.18);
  return mix(1.0, min(c, 5.0), eased(14.0, 4.0, deep) * eased(0.0, 0.5, deep) * 0.8);
}
