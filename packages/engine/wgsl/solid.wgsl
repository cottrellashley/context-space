// A solid shape. In front of this stand the words of the contract, the form, and `room`, `thing`, `layers`, `pen` and
// `surface`.

struct Corner {
  @location(0) at: vec3f,
  @location(1) normal: vec3f,
  @location(2) uv: vec2f,
  @location(3) colour: vec4f,
  @builtin(vertex_index) index: u32,
}
struct Seen {
  @builtin(position) screen: vec4f,
  @location(0) at: vec3f,
  @location(1) rest: vec3f,
  @location(2) normal: vec3f,
  @location(3) uv: vec2f,
  @location(4) colour: vec4f,
}

@vertex fn solid_corner(c: Corner) -> Seen {
  begin();
  let v = Vertex(c.at, c.normal, c.uv, c.colour, c.index);
  let p = place(v);
  var o: Seen;
  if (p.x > 1e29) {
    o.screen = vec4f(2.0, 2.0, 2.0, 1.0);
    return o;
  }
  o.at = p;
  o.rest = v.at;
  o.normal = faces(v);
  o.uv = v.uv;
  o.colour = v.colour;
  o.screen = room.clip * vec4f(to_room(p), 1.0);
  return o;
}

fn point_of(v: Seen, r: vec3f, front: bool) -> Point {
  var at: Point;
  at.at = v.at;
  at.rest = v.rest;
  at.normal = normalize(select(-v.normal, v.normal, front));
  at.uv = v.uv;
  at.colour = v.colour;
  at.toward = from_room(eye_from(r));
  at.pixel = width_at(r) / its.thing.scale;
  at.front = front;
  return at;
}

/// To the screen.
@fragment fn solid_seen(v: Seen, @builtin(front_facing) front: bool) -> Layers {
  begin();
  let at = point_of(v, to_room(v.at), front);
  let s = surface(at);
  if (CUT && s.cover < 0.5) { discard; }
  let p = v.at * its.thing.metres;
  let line = lines_of(s, p.z, dot(p, SLANTED), level_of(at.normal), v.screen.xy);
  return for_screen(s, normalize(turned_to_room(s.normal)), line, v.screen.xy);
}

/// To a plate.
@fragment fn solid_kept(v: Seen, @builtin(front_facing) front: bool) -> Raw {
  begin();
  let r = to_room(v.at);
  let s = surface(point_of(v, r, front));
  if (CUT && s.cover < 0.5) { discard; }
  return for_plate(s, normalize(turned_to_room(s.normal)), r.z * room.metres + room.base);
}

/// The same shape, as the lamp sees it.
@vertex fn solid_shade(c: Corner) -> @builtin(position) vec4f {
  begin();
  let p = place(Vertex(c.at, c.normal, c.uv, c.colour, c.index));
  if (p.x > 1e29) { return vec4f(2.0, 2.0, 2.0, 1.0); }
  let at = room.shade[SHADE] * vec4f(to_room(p), 1.0);
  // what stands far outside still throws its shadow in, however low the lamp
  return vec4f(at.xy, clamp(at.z, 0.0, 1.0), 1.0);
}
