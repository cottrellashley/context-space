// The light that falls on gas and on strokes.

/// The light of the lamp at a point. A lamp far away gives the same everywhere. One that stands inside the thing gives more
/// the closer the point is to it.
fn sunlight(p: vec3f) -> vec3f {
  let d = p - lamp.at;
  return lamp.light * (max(dot(lamp.at, lamp.at), 1.0) / max(dot(d, d), lamp.radius * lamp.radius));
}
fn skylight(n: vec3f) -> vec3f { return room.sky * (0.62 + 0.38 * n.z); }
