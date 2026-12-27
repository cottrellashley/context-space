// The wind, as a hand would draw it: a few long thin strokes that grow along their own way and fade from behind, and
// gusts that run over grass and leaves.

/// The way the wind blows over the cape, from a little east of north.
const WIND_WAY = vec2f(-0.259, -0.966);

/// How hard the wind presses here just now, from -1 to 1. It repeats after sixteen seconds.
fn gust(q: vec2f, beat: f32) -> f32 {
  let bent = noise(vec3f(q / 46.0, 2.0)); let t = beat * 6.2831853 / 16.0; let s = dot(q, WIND_WAY);
  return sin(s * 6.2831853 / 62.0 - t * 2.0 + 3.2 * bent) * (0.55 + 0.45 * sin(s * 6.2831853 / 23.0 - t * 5.0 + 5.0 * bent + q.x * 0.05));
}

struct Breath { at: vec3f, much: f32 }

/// A point of a stroke. `u` runs from 0 to 1 along it. `r` and `r2` belong to the stroke alone. Metres from its middle.
fn breath(u: f32, r: vec3f, r2: vec3f, beat: f32) -> Breath {
  let long = mix(34.0, 80.0, r.x); let s = (u - 0.5) * long; let side = vec2f(-WIND_WAY.y, WIND_WAY.x);
  var x = s; var y = 1.6 * sin(u * 7.0 + r.y * 6.28) * r.z; var z = 1.1 * sin(u * 9.0 + r2.x * 6.28) + 0.8 * u;
  // some of them curl over once
  if (r2.y > 0.55) { let c = clamp((u - 0.52) / 0.20, 0.0, 1.0); let wide = mix(1.3, 2.8, r2.z); x += wide * sin(c * 6.2831853) - c * wide * 0.8; z += wide * (1.0 - cos(c * 6.2831853)) * 0.9; }
  // it grows from its start, and its end follows
  let life = fract(beat / 16.0 * select(1.0, 2.0, r.z > 0.5) + r2.x); let head = life * 2.6; let tail = head - 1.0;
  let much = eased(head, head - 0.12, u) * eased(tail, tail + 0.55, u) * eased(0.0, 0.10, u) * eased(1.0, 0.90, u);
  return Breath(vec3f(WIND_WAY * x + side * y, z), much);
}
