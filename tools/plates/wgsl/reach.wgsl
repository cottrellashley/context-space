// Where the light reaches. The Sun goes over the place in many steps, and each dot writes down when it comes into the
// light and when it goes out of it. In the same way it is counted how much of the sky each dot sees.

struct Dot { place: vec3f, kind: f32, normal: vec3f, open: f32 }
@group(1) @binding(0) var<storage, read> dots: array<Dot>;
struct Day { last: f32, at: i32, many: i32, sky: f32, whole: f32, times: array<f32, 12> }
@group(1) @binding(1) var<storage, read_write> days: array<Day>;
@group(1) @binding(2) var shade_map: texture_depth_2d;
@group(1) @binding(3) var shade_near: sampler_comparison;

fn lit(p: vec3f, n: vec3f) -> f32 {
  let s = B.sun * vec4f(p + (n * 1.5 + B.toward.xyz) * B.toward.w, 1.0); let uv = s.xy * vec2f(0.5, -0.5) + 0.5; if (any(abs(s.xy) > vec2f(0.995))) { return 1.0; }
  let e = 1.0 / vec2f(textureDimensions(shade_map)); var sum = 0.0;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { sum += textureSampleCompareLevel(shade_map, shade_near, uv + vec2f(f32(x), f32(y)) * e, s.z); } }
  return sum / 9.0;
}

@compute @workgroup_size(64) fn begin(@builtin(global_invocation_id) id: vec3u, @builtin(num_workgroups) n: vec3u) {
  let i = id.y * n.x * 64u + id.x; if (i >= arrayLength(&days)) { return; } var d: Day; d.at = -1; days[i] = d;
}

@compute @workgroup_size(64) fn reach(@builtin(global_invocation_id) id: vec3u, @builtin(num_workgroups) n: vec3u) {
  let i = id.y * n.x * 64u + id.x; if (i >= arrayLength(&days)) { return; }
  let d = dots[i]; let facing = dot(d.normal, B.toward.xyz);
  if (B.step.z > 0.5) { let w = max(facing, 0.0); if (w > 0.0) { days[i].sky += w * lit(d.place, d.normal); days[i].whole += w; } return; }
  let leaf = d.kind == 2.0; if (facing <= 0.0 && !leaf) { return; }                       // it is dark there by itself
  let now_ = lit(d.place, select(d.normal, vec3f(0.0, 0.0, 1.0), leaf)); let k = i32(B.step.x); let was = days[i].last; let at = days[i].at; let many = days[i].many;
  if (at < 0) { if (now_ > 0.5) { days[i].times[0] = 0.0; days[i].many = 1; } }
  else if ((now_ > 0.5) != (was > 0.5) && many < 12) {
    let part = clamp((0.5 - was) / (now_ - was), 0.0, 1.0); days[i].times[many] = (mix(f32(at), f32(k), part) + 0.5) / B.step.y; days[i].many = many + 1;
  }
  days[i].last = now_; days[i].at = k;
}
