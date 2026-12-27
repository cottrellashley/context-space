// The clouds of the Earth. Where they are, how thick, and how high comes from a picture of the whole Earth on one day.
// What is finer than that picture is cut from rolling shapes. Places are metres from the middle of the globe.
//
// Low clouds lie between LOW and MID, high ones between MID and HIGH.

const LOW = 900.0; const MID = 3600.0; const HIGH = 11000.0;
const ROLLED = mat3x3f(0.36, 0.48, -0.8, -0.8, 0.6, 0.0, 0.48, 0.64, 0.6);

struct Cloud { light: vec3f, through: f32, far: f32 }

fn clouds_over(v: vec3f, wide: f32) -> vec2f {
  let up = normalize(v); let t = MIDDLE.y; let north = up.y * cos(t) + up.z * sin(t); let out = up.z * cos(t) - up.y * sin(t);
  let uv = vec2f(fract((MIDDLE.x + atan2(up.x, out)) / 6.28318530718 + 0.5), 0.5 - asin(clamp(north, -1.0, 1.0)) / 3.14159265359);
  return pow(textureSampleLevel(globe, smooth_round, uv, 1, clamp(log2(max(wide, 1.0) / 9800.0), 0.0, 6.0)).rg, vec2f(1.0 / 2.2));
}

/// How much cloud there is at a spot, 0 to 1. `wide` is how much a pixel or a step covers. `fair` strews small clouds of
/// fine weather, which the picture is too coarse to show.
fn cloud_at(v: vec3f, high: f32, over: vec2f, wide: f32, fair: f32, fine: bool) -> f32 {
  let q = ROLLED * v; let lod = clamp(log2(max(wide, 1.0) / 118.0), 0.0, 5.0);
  let vast = textureSampleLevel(roll_map, smooth_round, q / 410000.0, clamp(log2(max(wide, 1.0) / 3200.0), 0.0, 5.0));
  let wild = eased(0.30, 0.72, vast.a); let low_share = over.x * (1.0 - 0.7 * eased(0.40, 0.70, over.y));
  // from far away the picture of the day says it all, and no rolling shape is needed
  let plainly = eased(2500.0, 14000.0, wide); if (plainly >= 1.0 && over.x < 0.01) { return 0.0; }
  var cover: f32; var shape: f32;
  if (high < MID) {
    cover = clamp(max(low_share * mix(0.55 + 0.75 * wild, 1.0, plainly), fair * (0.20 + 0.80 * wild) * (1.0 - plainly)), 0.0, 1.0); let tower = eased(0.6, 0.9, over.x) * eased(0.45, 0.75, over.y);
    let top = LOW + mix(500.0, 2300.0, cover); let x = (high - LOW) / (top - LOW); shape = eased(0.0, 0.10, x) * max(eased(1.05, 0.35, x), tower); cover = max(cover, tower);
  } else {
    cover = over.x * eased(0.18, 0.55, over.y) * mix(0.6 + 0.6 * wild, 1.0, plainly); let mid = mix(4200.0, 9200.0, over.y); let half = 900.0 + 2300.0 * over.x; shape = eased(half, half * 0.35, abs(high - mid));
  }
  let smooth_ = pow(cover, 1.5) * shape * select(0.45, 0.07, high < MID); if (plainly >= 1.0) { return smooth_; }
  if (cover < 0.02 || shape <= 0.0) { return 0.0; }
  let broad = textureSampleLevel(roll_map, smooth_round, q / 15000.0, lod);  let s = mix(broad.r, vast.r, 0.32 + 0.4 * clamp(lod * 0.4, 0.0, 1.0));
  var d = clamp((s * shape - (1.0 - cover) * 0.92) / max(cover * 0.55, 0.06), 0.0, 1.0);
  d = mix(d, smooth_, plainly); if (d <= 0.0 || !fine) { return d; }
  if (wide < 900.0) {
    let small = textureSampleLevel(roll_map, smooth_round, q / 3100.0, clamp(log2(max(wide, 1.0) / 25.0), 0.0, 5.0)); let e = mix(small.g, small.b, 0.4) * eased(900.0, 200.0, wide);
    d = clamp((d - e * 0.42 * (1.0 - d * 0.6)) / (1.0 - e * 0.30), 0.0, 1.0);
  }
  return d;
}

fn cloud_thick(high: f32) -> f32 { return select(0.0035, 0.040, high < MID); }

/// Where a ray meets a ball around the middle: near and far. Both are below 0 when it does not.
fn cloud_ball(v: vec3f, d: vec3f, r: f32) -> vec2f {
  let l = length(v); let b = dot(v, d); let c = (l - r) * (l + r); let s = b * b - c; if (s < 0.0) { return vec2f(-1.0); }
  let q = -(b + select(-1.0, 1.0, b >= 0.0) * sqrt(s)); let t = vec2f(q, c / q); return vec2f(min(t.x, t.y), max(t.x, t.y));
}

fn clouds_look(eye: vec3f, d: vec3f, far: f32, pixel: f32, dice: f32, steps: i32, fair: f32) -> Cloud {
  let h = length(eye) - F.globe; let a = cloud_ball(eye, d, F.globe + LOW); let b = cloud_ball(eye, d, F.globe + MID); let c = cloud_ball(eye, d, F.globe + HIGH); let floor_ = cloud_ball(eye, d, F.globe - 200.0);
  var low = vec2f(0.0); var top = vec2f(0.0);
  if (h < LOW) { low = vec2f(a.y, b.y); top = vec2f(b.y, c.y); }
  else if (h < MID) { low = vec2f(0.0, select(b.y, a.x, a.x > 0.0)); if (a.x <= 0.0) { top = vec2f(b.y, c.y); } }
  else { let start = select(0.0, max(c.x, 0.0), h > HIGH); if (h > HIGH && c.y <= 0.0) { return Cloud(vec3f(0.0), 1.0, 1e9); } top = vec2f(start, select(c.y, b.x, b.x > 0.0)); if (b.x > 0.0) { low = vec2f(b.x, select(b.y, a.x, a.x > 0.0)); } }
  var end = far; if (floor_.x > 0.0) { end = min(end, floor_.x); } if (h < HIGH) { end = min(end, 110000.0); }
  let glance = dot(d, F.lamp.xyz); let phase = array<f32, 3>(cloud_phase(glance, 0.80), cloud_phase(glance, 0.45), cloud_phase(glance, 0.15));
  var light = vec3f(0.0); var through = 1.0; var sum = 0.0; var weight = 0.0;
  for (var part = 0; part < 2; part++) {
    let is_low = (part == 0) == (h < MID); var s = select(top, low, is_low); s.y = min(s.y, end); if (s.y <= s.x || through < 0.01) { continue; }
    let n = select(steps / 3, steps, is_low); let long = (s.y - s.x) / f32(n);
    for (var i = 0; i < n; i++) {
      let t = s.x + (f32(i) + dice) * long; let v = eye + d * t; let high = length(v) - F.globe; let wide = max(t * pixel, long * 0.35);
      let over = clouds_over(v, t * pixel); let much = cloud_at(v, high, over, wide, fair, true); if (much <= 0.0) { continue; }
      let thick = much * cloud_thick(high); let up = v / length(v);
      // how much cloud lies between here and the Sun
      var tau = 0.0; var reach = 50.0; var gone = 0.0;
      for (var k = 0; k < 5; k++) { let w = v + F.lamp.xyz * (gone + reach * 0.5); let hw = length(w) - F.globe; if (hw > LOW && hw < HIGH) { tau += cloud_at(w, hw, over, max(wide, reach), fair, k < 2) * cloud_thick(hw) * reach; } gone += reach; reach *= 2.3; }
      let sun = air_sun(v / F.globe, F.lamp.xyz) * F.lamp.w; let sky = air_sky(v / F.globe, up, F.sun);
      // light that has been sent on many times goes deeper and forgets where it came from
      var back = vec3f(0.0); var a_ = 1.0; var b_ = 1.0;
      for (var o = 0; o < 3; o++) { back += sun * a_ * phase[o] * exp(-tau * b_); a_ *= 0.62; b_ *= 0.24; }
      let x = clamp((high - LOW) / 2200.0, 0.0, 1.0); back = back * 1.55 + sky * (0.30 + 0.45 * x) + sun * max(dot(up, F.lamp.xyz), 0.0) * 0.05 * (1.0 - x);
      let pass_ = exp(-thick * long); let share = through * (1.0 - pass_); light += back * share; sum += t * share; weight += share; through *= pass_;
      if (through < 0.01) { break; }
    }
  }
  if (weight <= 0.0) { return Cloud(vec3f(0.0), 1.0, 1e9); }
  // clouds near the horizon fade, as they are too far away to be told apart
  return Cloud(light, through, sum / weight);
}
/// How much light goes on in a direction, in shares of white chalk.
fn cloud_phase(c: f32, g: f32) -> f32 {
  let one = (1.0 - g * g) / pow(max(1.0 + g * g - 2.0 * g * c, 1e-4), 1.5); let b = -0.25 * g; let two = (1.0 - b * b) / pow(max(1.0 + b * b - 2.0 * b * c, 1e-4), 1.5); return 0.25 * mix(two, one, 0.62);
}

/// How much sunlight the clouds let down to a place, 0 to 1.
fn cloud_shade(v: vec3f, fair: f32, wide: f32) -> f32 {
  let l = length(v); if (l - F.globe > MID || dot(v, F.lamp.xyz) < 0.0) { return 1.0; } var tau = 0.0; let at = array<f32, 4>(1300.0, 1900.0, 2700.0, 7600.0); let deep = array<f32, 4>(500.0, 700.0, 900.0, 3500.0);
  for (var i = 0; i < 4; i++) { let t = cloud_ball(v, F.lamp.xyz, F.globe + at[i]).y; if (t <= 0.0) { continue; } let w = v + F.lamp.xyz * t; tau += cloud_at(w, at[i], clouds_over(w, wide), max(wide * 4.0, 120.0), fair, false) * cloud_thick(at[i]) * deep[i]; }
  return 0.06 + 0.94 * exp(-tau * 0.55);
}
