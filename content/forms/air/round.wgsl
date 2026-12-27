/// The light of the whole sky on three small walls: one faces up, one the Sun's side of the horizon, and one the other side.
fn fill(at: vec3u) -> vec4f {
  let mu_sun = sun_from(outset(at.x, 64.0));
  let r = state.radius + 0.002 + pow(outset(at.y, 16.0), 2.0) * (state.high - 0.01);
  let sun = vec3f(sqrt(max(0.0, 1.0 - mu_sun * mu_sun)), 0.0, mu_sun);
  let wall = array(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), vec3f(-1.0, 0.0, 0.0))[at.z];
  var sum = vec3f(0.0);
  const A = 12; const B = 24;
  for (var a = 0; a < A; a++) { for (var b = 0; b < B; b++) {
    let z = pow((f32(a) + 0.5) / f32(A), 1.5); let dz = 1.5 * pow((f32(a) + 0.5) / f32(A), 0.5) / f32(A);
    let p = 2.0 * PI_AIR * (f32(b) + 0.5) / f32(B); let s = sqrt(1.0 - z * z); let w = vec3f(s * cos(p), s * sin(p), z);
    let face = max(dot(w, wall), 0.0);
    if (face > 0.0) { sum += air_way(r, w.z, mu_sun, dot(w, sun), 1e9, 14, 0.5).light * face * dz * 2.0 * PI_AIR / f32(B); }
  } }
  return vec4f(sum, 1.0);
}
