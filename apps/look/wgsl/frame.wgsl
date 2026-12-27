struct Frame {
  clip: mat4x4f,        // from metres beside the eye to the screen, with the shake that smooths edges
  unclip: mat4x4f,
  still: mat4x4f,       // the same without the shake
  last: mat4x4f,        // the picture before, from metres beside the eye of then
  eye: vec3f, pixel: f32,
  eye_last: vec3f, beat: f32,
  sun: vec3f, year: f32,
  size: vec2f, shake: vec2f,
  exposure: f32, count: f32, look: f32, globe: f32,
  toward: vec3f, wind: f32,
  shade: array<mat4x4f, 3>,
  reach: vec4f,         // half the width of each shadow picture, in metres
  tune: vec4f,
  lamp: vec4f,          // the way to the Sun, or at night to the Moon, and how bright it is beside the Sun
  steep: vec4f,         // how steep the waves of each patch are, and those finer than all
}
@group(0) @binding(0) var<uniform> F: Frame;
@group(0) @binding(1) var smooth_stop: sampler;
@group(0) @binding(2) var fine_stop: sampler;
@group(0) @binding(3) var smooth_round: sampler;
@group(0) @binding(4) var heights: texture_2d_array<f32>;
@group(0) @binding(5) var colours: texture_2d_array<f32>;
@group(0) @binding(6) var shapes: texture_2d_array<f32>;
@group(0) @binding(7) var thin_map: texture_2d<f32>;
@group(0) @binding(8) var many_map: texture_2d<f32>;
@group(0) @binding(9) var round_sky_map: texture_2d_array<f32>;
@group(0) @binding(10) var waves_map: texture_2d_array<f32>;
@group(0) @binding(15) var roll_map: texture_3d<f32>;
@group(0) @binding(14) var sky_map: texture_2d<f32>;
@group(0) @binding(12) var globe: texture_2d_array<f32>;    // the whole Earth, and its clouds

fn thin(uv: vec2f) -> vec4f { return textureSampleLevel(thin_map, smooth_stop, uv, 0.0); }
fn many(uv: vec2f) -> vec4f { return textureSampleLevel(many_map, smooth_stop, uv, 0.0); }
fn round_sky(uv: vec2f, layer: i32) -> vec4f { return textureSampleLevel(round_sky_map, smooth_stop, uv, layer, 0.0); }

/// From metres beside the middle of the place to the globe's own space, turned so that the place is at the top.
fn on_globe(p: vec3f) -> vec3f { return vec3f(p.xy, p.z + F.globe) / F.globe; }

fn chance(p: vec2f) -> f32 {
  // interleaved gradient noise: Jimenez, 2014
  let q = p + 5.588238 * (F.count % 64.0);
  return fract(52.9829189 * fract(dot(q, vec2f(0.06711056, 0.00583715))));
}

/// Lay a flat map around the place onto the globe. `h` is metres above the sea.
fn lay(q: vec2f, h: f32) -> vec3f {
  let r = length(q); let a = r / F.globe;
  let s = select(sin(a) / max(r, 1e-6), 1.0 / F.globe, a < 1e-4);
  let half = sin(a * 0.5);
  return vec3f(q * s * (F.globe + h), h * cos(a) - 2.0 * F.globe * half * half);
}

/// Turn a direction of the flat map to the direction it has on the globe.
fn turn(q: vec2f, n: vec3f) -> vec3f {
  let r = length(q); if (r < 1.0) { return n; }
  let d = q / r; let a = r / F.globe; let out = vec3f(d * cos(a), -sin(a)); let side = vec3f(-d.y, d.x, 0.0); let up = vec3f(d * sin(a), cos(a));
  return out * dot(n.xy, d) + side * dot(n.xy, vec2f(-d.y, d.x)) + up * n.z;
}

/// The flat map place of a point beside the middle.
fn unlay(p: vec3f) -> vec2f {
  let v = vec3f(p.xy, p.z + F.globe); let s = length(v.xy); let a = atan2(s, v.z);
  return p.xy * select(a * F.globe / max(s, 1e-6), F.globe / v.z, a < 1e-4);
}

fn above_sea(p: vec3f) -> f32 {
  return (dot(p, p) + 2.0 * p.z * F.globe) / (length(vec3f(p.xy, p.z + F.globe)) + F.globe);
}

fn eased(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }

var<private> now: Now;

const PATCH = array<f32, 3>(397.0, 61.0, 11.0);

/// The sky as it is seen from the sea below the eye, by direction.
fn sky_uv(d: vec3f) -> vec2f {
  let e = asin(clamp(d.z, -1.0, 1.0)) / 1.5707963; return vec2f(atan2(d.y, d.x) / 6.28318530718 + 0.5, 0.5 - 0.5 * sign(e) * sqrt(abs(e)));
}
fn sky_way(uv: vec2f) -> vec3f {
  let y = 1.0 - 2.0 * uv.y; let e = sign(y) * y * y * 1.5707963; let a = (uv.x - 0.5) * 6.28318530718; return vec3f(cos(a) * cos(e), sin(a) * cos(e), sin(e));
}
