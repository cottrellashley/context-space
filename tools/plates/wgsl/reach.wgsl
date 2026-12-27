// Where the light reaches. The Sun goes over the place in many steps, and each dot writes down when it comes into the
// light and when it goes out of it. In the same way it is counted how much of the sky each dot sees.

struct Dot { place: vec3f, kind: f32, normal: vec3f, open: f32 }
@group(1) @binding(0) var<storage, read> dots: array<Dot>;
struct Day { last: f32, at: i32, many: i32, sky: f32, whole: f32, times: array<f32, 12> }
@group(1) @binding(1) var<storage, read_write> days: array<Day>;
@group(1) @binding(2) var shade_map: texture_depth_2d;
@group(1) @binding(3) var shade_near: sampler_comparison;

@group(1) @binding(4) var shade_parts: texture_depth_2d;

/// How much of a dot has nothing between itself and the light, asked at four spots of it.
fn passes(map: texture_depth_2d, s: vec3f, wide: f32) -> f32 {
  let uv = s.xy * vec2f(0.5, -0.5) + 0.5; if (any(abs(s.xy) > vec2f(0.995))) { return 1.0; } let e = max(wide * 0.25, 0.5 / f32(textureDimensions(map).x)); var sum = 0.0;
  for (var k = 0; k < 4; k++) { sum += textureSampleCompareLevel(map, shade_near, uv + (vec2f(f32(k & 1), f32(k >> 1)) - 0.5) * 2.0 * e, s.z) * 0.25; }
  return sum;
}
@group(1) @binding(5) var<storage, read_write> still: array<f32>;
/// What is sent away: from when to when, four times, in bytes, and how much of the sky is seen.
@group(1) @binding(6) var<storage, read_write> told: array<array<u32, 3>>;

fn past_ground(p: vec3f, n: vec3f) -> f32 { return passes(shade_map, (B.sun * vec4f(p + (n * 1.5 + B.toward.xyz) * B.toward.w, 1.0)).xyz, B.dot * length(B.sun[0].xy) * 0.5); }
fn past_parts(p: vec3f, n: vec3f) -> f32 { return passes(shade_parts, (B.sun_parts * vec4f(p + (n * 1.5 + B.toward.xyz) * 0.022, 1.0)).xyz, B.dot * length(B.sun_parts[0].xy) * 0.5); }
fn index(id: vec3u, n: vec3u) -> u32 { return id.y * n.x * 64u + id.x; }

@compute @workgroup_size(64) fn begin(@builtin(global_invocation_id) id: vec3u, @builtin(num_workgroups) n: vec3u) {
  let i = index(id, n); if (i >= arrayLength(&days)) { return; } var d: Day; d.at = -1; days[i] = d;
}

fn note(i: u32, now_: f32, facing: f32) {
  if (B.step.z > 0.5) { days[i].sky += facing * now_; days[i].whole += facing; return; }
  let k = i32(B.step.x); let was = days[i].last; let at = days[i].at; let many = days[i].many;
  if (at < 0) { if (now_ > 0.5) { days[i].times[0] = 0.0; days[i].many = 1; } }
  else if ((now_ > 0.5) != (was > 0.5) && many < 12) {
    let part = clamp((0.5 - was) / (now_ - was), 0.0, 1.0); days[i].times[many] = (mix(f32(at), f32(k), part) + 0.5) / B.step.y; days[i].many = many + 1;
  }
  days[i].last = now_; days[i].at = k;
}
/// It is dark by itself on a side that faces away, but light comes through leaves.
fn way_of(d: Dot) -> vec3f { return select(d.normal, vec3f(0.0, 0.0, 1.0), d.kind == 2.0 && B.step.z < 0.5); }

/// The ground and what grows there. It is the same in every year.
@compute @workgroup_size(64) fn reach_still(@builtin(global_invocation_id) id: vec3u, @builtin(num_workgroups) n: vec3u) {
  let i = index(id, n); if (i >= arrayLength(&days)) { return; } let d = dots[i]; let way_ = way_of(d); let facing = dot(way_, B.toward.xyz);
  var now_ = 0.0; if (facing > 0.0) { now_ = past_ground(d.place, way_); } still[i] = now_; if (facing > 0.0) { note(i, now_, facing); }
}
/// The same with a thing made of parts. Only it, and what lies in its shadow, has to be looked at anew.
@compute @workgroup_size(64) fn reach(@builtin(global_invocation_id) id: vec3u, @builtin(num_workgroups) n: vec3u) {
  let i = index(id, n); if (i >= arrayLength(&days)) { return; } let d = dots[i]; let way_ = way_of(d); let facing = dot(way_, B.toward.xyz); if (facing <= 0.0) { return; }
  var now_ = 0.0; if (d.kind == 1.0) { now_ = past_ground(d.place, way_); } else { now_ = still[i]; } if (now_ > 0.0) { now_ = min(now_, past_parts(d.place, way_)); } note(i, now_, facing);
}

/// Four stretches at the most. The shortest ones and the shortest gaps go first.
@compute @workgroup_size(64) fn tell(@builtin(global_invocation_id) id: vec3u, @builtin(num_workgroups) n: vec3u) {
  let i = index(id, n); if (i >= arrayLength(&days)) { return; } var t = days[i].times; var many = days[i].many; if ((many & 1) == 1) { t[min(many, 11)] = 1.0; many += 1; }
  while (many > 8) {
    var least = 2.0; var which = 0; for (var k = 0; k + 1 < many; k++) { let long = t[k + 1] - t[k]; if (long < least) { least = long; which = k; } }
    for (var k = which; k + 2 < many; k++) { t[k] = t[k + 2]; } many -= 2;
  }
  // a stretch that is not there begins when the day ends, and ends when it begins
  var o = array<u32, 3>(0u, 0u, 0u); for (var k = 0; k < 8; k++) { var v = select(1.0, 0.0, (k & 1) == 1); if (k < many) { v = t[k]; } o[k / 4] |= u32(round(clamp(v, 0.0, 1.0) * 255.0)) << u32((k & 3) * 8); }
  o[2] = u32(round(255.0 * dots[i].open * select(1.0, days[i].sky / days[i].whole, days[i].whole > 0.0))) | (u32(many / 2) << 8u); told[i] = o;
}
