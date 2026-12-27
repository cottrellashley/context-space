fn ground_of(up: vec3f, step_: f32) -> Ground {
  return Ground(up, degrees(atan2(up.y, up.x)), degrees(asin(clamp(up.z, -1.0, 1.0))), up * eye.unit, step_, 0.0, up, vec2f(0.0));
}
fn place(v: Vertex) -> vec3f { return v.at * (1.0 + height(ground_of(v.at, 5000.0)) / eye.unit); }
fn surface(at: Point) -> Surface {
  let up = normalize(at.at);
  // the slope over about as much of the ground as the net or a pixel can tell
  let foot = max(at.pixel, 0.0031);
  let x = normalize(cross(select(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), abs(up.z) > 0.9), up));
  let y = cross(up, x);
  var g = ground_of(up, foot * eye.unit);
  g.height = height(g);
  var slope = vec2f(0.0);
  for (var i = 0; i < 4; i++) {
    let o = array(vec2f(1.0, 0.0), vec2f(-1.0, 0.0), vec2f(0.0, 1.0), vec2f(0.0, -1.0))[i];
    slope += o * height(ground_of(normalize(up + (x * o.x + y * o.y) * foot), foot * eye.unit));
  }
  slope /= 2.0 * foot * eye.unit;
  g.normal = normalize(up - x * slope.x - y * slope.y);
  return ground(g);
}
