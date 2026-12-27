// The ground of the Earth, read from nested squares around a place that is well measured.
//
// Square k reaches 128 * 2^k metres each way from the middle of the place. Each has as many points as the next, so the
// ground is fine where people go and coarse on the far side of the sea. Beyond the last square, one picture of the whole
// Earth takes over. Everything that reads height or colour goes through this file and nothing else.

const SQUARES = 16;
const INNER = 128.0;

/// Where the middle of the squares is: east and north, in radians.
const MIDDLE = vec2f(24.02459, 37.650212) * 0.017453292519943;
/// Where the last square ends, and the picture of the whole Earth goes on.
const LAST = INNER * 32768.0;

/// Where a place of the flat map is in the picture of the whole Earth.
fn globe_uv(q: vec2f) -> vec2f {
  let r = length(q); let a = r / 6371000.0; let d = q / max(r, 1.0); let s = sin(a);
  let up = vec3f(d.x * s, d.y * s, cos(a)); let t = MIDDLE.y;
  let north = up.y * cos(t) + up.z * sin(t); let out = up.z * cos(t) - up.y * sin(t);
  let lon = MIDDLE.x + atan2(up.x, out); return vec2f(fract(lon / 6.28318530718 + 0.5), 0.5 - asin(clamp(north, -1.0, 1.0)) / 3.14159265359);
}

/// How much of the picture of the whole Earth to use.
fn beyond(q: vec2f) -> f32 { return smoothstep(0.80, 0.97, max(abs(q.x), abs(q.y)) / LAST); }

struct Spot { k: i32, next: i32, share: f32 }

/// Which square to read at a place, and how much of the next one to mix in, so that no edge shows.
fn spot(q: vec2f, step: f32, finest: f32) -> Spot {
  let reach = max(max(abs(q.x), abs(q.y)), 1.0);
  let k_in = max(ceil(log2(reach / INNER)), 0.0);
  let edge = smoothstep(0.86, 0.985, reach / (INNER * exp2(k_in)));
  let by_step = max(log2(max(step, 1e-3) / finest), 0.0);
  let k_step = floor(by_step);
  let k = min(max(k_in, k_step), f32(SQUARES - 1));
  var share = 0.0;
  if (k_in >= k) { share = edge; }
  if (k_step >= k) { share = max(share, fract(by_step)); }
  return Spot(i32(k), min(i32(k) + 1, SQUARES - 1), share);
}

fn square_uv(q: vec2f, k: i32) -> vec2f {
  let half = INNER * exp2(f32(k));
  return vec2f(q.x, -q.y) / (2.0 * half) + 0.5;
}

fn height_in(q: vec2f, k: i32) -> f32 {
  return textureSampleLevel(heights, smooth_stop, square_uv(q, k), k, 0.0).r;
}

/// Metres above the sea, for spots that are `step` metres apart. Below 0 is the floor of the sea.
fn ground_height(q: vec2f, step: f32) -> f32 {
  let out = beyond(q);
  if (out > 0.0) {
    let dry = textureSampleLevel(globe, smooth_stop, globe_uv(q), 0, 0.0).a;
    return mix(height_in(q, SQUARES - 1), mix(-3000.0, 300.0, dry), out);
  }
  let s = spot(q, step, 0.25);
  let a = height_in(q, s.k);
  if (s.share <= 0.0) { return a; }
  return mix(a, height_in(q, s.next), s.share);
}

struct Land { colour: vec3f, built: f32, slope: vec3f, open: f32, green: f32 }

/// Colour, slope, openness to the sky and greenness. `dx` and `dy` are how far a pixel reaches, in metres.
fn land_at(q: vec2f, dx: vec2f, dy: vec2f) -> Land {
  let s = spot(q, 0.0, 1.0);
  var a = textureSampleGrad(colours, fine_stop, square_uv(q, s.k), s.k, vec2f(dx.x, -dx.y) / (2.0 * INNER * exp2(f32(s.k))), vec2f(dy.x, -dy.y) / (2.0 * INNER * exp2(f32(s.k))));
  var b = textureSampleGrad(shapes, fine_stop, square_uv(q, s.k), s.k, vec2f(dx.x, -dx.y) / (2.0 * INNER * exp2(f32(s.k))), vec2f(dy.x, -dy.y) / (2.0 * INNER * exp2(f32(s.k))));
  if (s.share > 0.0) {
    let n = 2.0 * INNER * exp2(f32(s.next));
    a = mix(a, textureSampleGrad(colours, fine_stop, square_uv(q, s.next), s.next, vec2f(dx.x, -dx.y) / n, vec2f(dy.x, -dy.y) / n), s.share);
    b = mix(b, textureSampleGrad(shapes, fine_stop, square_uv(q, s.next), s.next, vec2f(dx.x, -dx.y) / n, vec2f(dy.x, -dy.y) / n), s.share);
  }
  let out = beyond(q);
  if (out > 0.0) {
    let size = max(length(dx), length(dy)) / 40075000.0 * f32(textureDimensions(globe).x);
    a = mix(a, vec4f(textureSampleLevel(globe, smooth_stop, globe_uv(q), 0, max(log2(size), 0.0)).rgb, 0.0), out);
    b = mix(b, vec4f(0.50196, 0.50196, 1.0, 0.3), out);
  }
  let xy = (b.xy * 255.0 - 128.0) / 127.0;
  return Land(a.rgb, a.a, vec3f(xy, sqrt(max(0.02, 1.0 - dot(xy, xy)))), b.z, b.w);
}
