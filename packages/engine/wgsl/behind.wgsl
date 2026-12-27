// What gas there is in the picture, for all that is drawn over the page. It is told in `gas_light` and `gas_marks`, which are
// the first two of group 3.

/// How much of something comes through the gas before it. `s` is where it is on the screen, from -1 to 1.
fn through_gas(p: vec3f, s: vec2f) -> f32 {
  let uv = clamp(s * vec2f(0.5, -0.5) + 0.5, vec2f(0.0), vec2f(1.0));
  let seen = textureSampleLevel(gas_light, smooth_, uv, 0.0).w;
  if (seen > 0.999) { return 1.0; }
  // marks are not mixed, because a line of sight that misses the gas has none
  let marks = textureLoad(gas_marks, vec2u(uv * vec2f(textureDimensions(gas_marks)) * 0.9999), 0);
  return left_at(seen, marks, along_ray(to_room(p)));
}
/// The light of the gas at a spot of the screen.
fn light_of_gas(s: vec2f) -> vec3f {
  return textureSampleLevel(gas_light, smooth_, clamp(s * vec2f(0.5, -0.5) + 0.5, vec2f(0.0), vec2f(1.0)), 0.0).rgb;
}
/// The light that a stroke is drawn with: its own, or that of the gas that it lies in.
fn light_of(way: Way, s: vec2f) -> vec3f {
  return select(light_of_gas(s), way.light, grey(way.light) > 0.0);
}
