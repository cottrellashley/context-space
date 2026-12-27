// Who stands in whose light. `shade_map` and `shade_near` come from the pass that uses this.

const DISC = array(vec2f(-0.326, -0.406), vec2f(-0.840, -0.074), vec2f(-0.696, 0.457), vec2f(-0.203, 0.621), vec2f(0.962, -0.195), vec2f(0.473, -0.480), vec2f(0.519, 0.767), vec2f(0.185, -0.893), vec2f(0.507, 0.064), vec2f(0.896, 0.412), vec2f(-0.322, -0.933), vec2f(-0.792, -0.598), vec2f(0.053, 0.121), vec2f(-0.150, 0.250), vec2f(0.350, 0.330), vec2f(-0.480, 0.020));

/// How much of the Sun is seen past the things that stand near. The edge of a shadow is softer the farther it falls.
fn past_things(p: vec3f, n: vec3f, spin: f32) -> f32 {
  for (var i = 0; i < 3; i++) {
    let r = F.reach[i]; let texel = 2.0 * r / f32(textureDimensions(shade_map).x);
    let s = F.shade[i] * vec4f(p + n * texel * 1.6, 1.0); let uv = s.xy * vec2f(0.5, -0.5) + 0.5;
    if (all(abs(s.xy) < vec2f(0.96)) && s.z > 0.0 && s.z < 1.0) {
      let turn_ = mat2x2f(cos(spin), sin(spin), -sin(spin), cos(spin)); let deep = 3000.0; let px = vec2f(textureDimensions(shade_map).xy);
      // first find how far away what throws the shadow is
      var sum = 0.0; var hit = 0.0; let look = min(0.0047 * 60.0, r * 0.05) / (2.0 * r);
      for (var k = 0; k < 12; k++) { let d = textureLoad(shade_map, vec2i((uv + turn_ * DISC[k] * look) * px), i, 0); if (d > s.z) { sum += d - s.z; hit += 1.0; } }
      if (hit < 0.5) { return 1.0; }
      let wide = clamp(sum / hit * deep * 0.0047, texel * 0.9, 3.0) / (2.0 * r);
      var lit = 0.0; for (var k = 0; k < 16; k++) { lit += textureSampleCompareLevel(shade_map, shade_near, uv + turn_ * DISC[k] * wide, i, s.z); }
      return lit / 16.0;
    }
  }
  return 1.0;
}

/// How much of the Sun is seen past hills, by walking over the land towards it.
fn past_hills(p: vec3f, start: f32, jitter: f32) -> f32 {
  let q = unlay(p); let h = above_sea(p); let d = F.lamp.xy; let level = length(d); if (F.lamp.z > 0.75) { return 1.0; }
  // only right near the place, where the flat map and the globe agree. Farther off, the slope of the land says enough
  let far = length(q); if (far > 6e5) { return 1.0; }
  let up = normalize(vec3f(p.xy, p.z + F.globe)); let rise = dot(F.lamp.xyz, up); let along = normalize(F.lamp.xyz - up * rise); let to = normalize(vec2f(along.xy));
  let slope = rise / sqrt(max(1e-4, 1.0 - rise * rise)); var seen = 1.0; var t = start * (1.0 + jitter);
  for (var i = 0; i < 22; i++) {
    let g = ground_height(q + to * t, t * 0.12) ; let ray = h + t * slope + t * t / (2.0 * F.globe);
    seen = min(seen, 0.5 + (ray - g) / (t * 0.0093)); if (seen <= 0.0 || ray > 5000.0) { break; }
    t *= 1.45;
  }
  return clamp(seen, 0.0, 1.0);
}
