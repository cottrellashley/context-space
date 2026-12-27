// A solid shape. In front of this stand the words of the contract, the form, and `room`, `thing`, `layers` and `pen`.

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
  let slanted = dot(p, SLANTED);
  let loose = drift(v.screen.xy);
  let level = level_lines(vec2f(p.z, change(p.z)), vec2f(slanted, change(slanted)), level_of(at.normal), loose);
  let own = own_lines(vec2f(s.rule.x, change(s.rule.x)), vec2f(s.rule.y, change(s.rule.y)), loose);
  let line = select(select(level, own, s.rule.x < 1e29), NO_LINE, s.hand == BARE);

  var o: Layers;
  o.colour = vec4f(s.colour, s.open);
  o.face = folded(normalize(turned_to_room(s.normal)));
  o.ink = vec4f(line, 0.0, s.made);
  let glows = grey(s.glow) > 0.0;
  o.what = named(its.thing.number, s.part, select(s.hand, GLOWS, glows), s.rough, grey(s.through), 1.0, false);
  if (glows) {
    let lit = s.colour * lamp.light * max(dot(s.normal, lamp.toward), 0.0);
    o.colour = light_in(s.glow + lit, fract(52.9829189 * fract(dot(v.screen.xy, vec2f(0.06711056, 0.00583715)))));
  }
  return o;
}

/// To a plate.
@fragment fn solid_kept(v: Seen, @builtin(front_facing) front: bool) -> Raw {
  begin();
  let r = to_room(v.at);
  let s = surface(point_of(v, r, front));
  if (CUT && s.cover < 0.5) { discard; }
  var o: Raw;
  o.colour = vec4f(s.colour, s.open);
  o.face = folded(normalize(turned_to_room(s.normal)));
  o.what = named(its.thing.number, s.part, s.hand, s.rough, grey(s.through), 1.0, true);
  o.high = r.z * room.metres + room.base;
  o.made = vec2f(s.made, its.thing.turn);
  o.rule = ruling(s.rule, dpdx(s.rule), dpdy(s.rule));
  return o;
}

/// How much a number changes from one pixel to the next.
fn change(x: f32) -> f32 {
  return length(vec2f(dpdx(x), dpdy(x)));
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
