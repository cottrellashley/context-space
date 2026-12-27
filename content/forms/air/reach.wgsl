/// How much of the Sun is above the edge of the ground, from a height. Half of it at the very edge.
fn air_risen(r: f32, mu: f32) -> f32 {
  let edge = -sqrt(max(0.0, 1.0 - pow(state.radius / max(r, state.radius), 2.0)));
  return smoothstep(-0.0047, 0.0047, mu - edge);
}

/// The sunlight that is left at a height, for a Sun with cosine mu to straight up.
fn air_left(r: f32, mu: f32) -> vec3f {
  let uv = thin_uv(r, mu);
  return thin(vec2f(inset(uv.x, 256.0), inset(uv.y, 64.0))).rgb * air_risen(r, mu);
}
