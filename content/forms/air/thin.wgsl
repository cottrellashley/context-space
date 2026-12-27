/// How much light is left after the whole way out of the air.
fn fill(at: vec3u) -> vec4f {
  let c = thin_from(vec2f(outset(at.x, 256.0), outset(at.y, 64.0)));
  let far = max(0.0, air_meet(c.x, c.y, air_top()).y);
  var lost = vec3f(0.0);
  const N = 48;
  for (var i = 0; i < N; i++) {
    let t = (f32(i) + 0.5) / f32(N) * far;
    let r = sqrt(c.x * c.x + t * t + 2.0 * c.x * c.y * t);
    lost += air_mix(r - state.radius).lost * far / f32(N);
  }
  return vec4f(exp(-lost), 1.0);
}
