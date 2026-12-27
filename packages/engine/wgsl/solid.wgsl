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

@fragment fn solid_seen(v: Seen, @builtin(front_facing) front: bool) -> Layers {
  begin();
  let r = to_room(v.at);
  let wide = width_at(r) / its.thing.scale;
  var at: Point;
  at.at = v.at;
  at.rest = v.rest;
  at.normal = normalize(select(-v.normal, v.normal, front));
  at.uv = v.uv;
  at.colour = v.colour;
  at.toward = from_room(eye_from(r));
  at.pixel = wide;
  at.front = front;
  let s = surface(at);
  if (CUT && s.cover < 0.5) { discard; }

  let m = its.thing.metres;
  let p = v.at * m;
  let slanted = dot(p, SLANTED);
  let per = array<vec2f, 4>(change(s.rule.x), change(s.rule.y), change(p.z), change(slanted));
  let need = pen(s, v.rest * m, eased(0.86, 0.97, abs(at.normal.z)),
    vec4f(s.rule, length(per[0]), length(per[1])), vec2f(p.z, length(per[2])), vec2f(slanted, length(per[3])), wide * m);

  let n = turned_to_room(s.normal);
  let blot = blots(v.rest * m, wide * m);
  // the colour of what comes to be runs in from one side
  let ran = 0.5 + 0.5 * blot;
  let laid = eased(0.0, 0.1, s.made * 1.52 - 0.42 - ran);
  let begun = mix(eased(0.0, 0.1, s.made * 1.8 - ran * 0.8), 1.0, laid);
  var o: Layers;
  o.colour = vec4f(s.colour, s.open);
  o.face = folded(normalize(n));
  o.ink = vec4f(clamp(mix(1.0, need, begun), 0.0, 1.0), 0.5 + 0.5 * blot, laid, 1.0);
  o.what = named(its.thing.number, s.part, s.hand, s.rough, grey(s.through), false);
  if (grey(s.glow) > 0.0) {
    let lit = s.colour * lamp.light * max(dot(s.normal, lamp.toward), 0.0);
    o.colour = light_in(s.glow + lit, fract(52.9829189 * fract(dot(v.screen.xy, vec2f(0.06711056, 0.00583715)))));
    o.what |= LIT;
  }
  return o;
}

/// How much a number changes from one pixel to the next, to the right and down.
fn change(x: f32) -> vec2f {
  return vec2f(dpdx(x), dpdy(x));
}

/// The same shape, as the lamp sees it.
@vertex fn solid_shade(c: Corner) -> @builtin(position) vec4f {
  begin();
  let p = place(Vertex(c.at, c.normal, c.uv, c.colour, c.index));
  if (p.x > 1e29) { return vec4f(2.0, 2.0, 2.0, 1.0); }
  return room.shade[SHADE] * vec4f(to_room(p), 1.0);
}
