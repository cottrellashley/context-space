// What a surface tells the pen. In front of this stand the words of the contract, `room`, `thing`, `layers` and `pen`.

/// Lays a surface down for the screen. `face` is which way it faces in the room, `line` is the line of the pen there, and `px`
/// is the pixel.
fn for_screen(s: Surface, face: vec3f, line: vec2f, px: vec2f) -> Layers {
  var o: Layers;
  let glows = grey(s.glow) > 0.0;
  o.colour = vec4f(s.colour, s.open);
  o.face = folded(face);
  o.ink = vec4f(select(line, NO_LINE, s.hand == BARE), 0.0, s.made);
  o.what = named(its.thing.number, s.part, select(s.hand, GLOWS, glows), s.rough, grey(s.through), 1.0, false);
  if (glows) {
    let lit = s.colour * lamp.light * max(dot(s.normal, lamp.toward), 0.0);
    o.colour = light_in(s.glow + lit, fract(52.9829189 * fract(dot(px, vec2f(0.06711056, 0.00583715)))));
  }
  return o;
}

/// The same for a plate. `high` is in metres above the sea.
fn for_plate(s: Surface, face: vec3f, high: f32) -> Raw {
  var o: Raw;
  o.colour = vec4f(s.colour, s.open);
  o.face = folded(face);
  o.what = named(its.thing.number, s.part, s.hand, s.rough, grey(s.through), 1.0, true);
  o.high = high;
  o.made = vec2f(s.made, its.thing.turn);
  o.rule = ruling(s.rule, dpdx(s.rule), dpdy(s.rule));
  return o;
}

/// The lines that a surface has a rule for, or else level ones. `high` is the height of the spot and `slanted` how far along it
/// lies for the lines that cross them, both in metres.
fn lines_of(s: Surface, high: f32, slanted: f32, level: f32, px: vec2f) -> vec2f {
  let loose = drift(px);
  let along = level_lines(vec2f(high, change(high)), vec2f(slanted, change(slanted)), level, loose);
  let own = own_lines(vec2f(s.rule.x, change(s.rule.x)), vec2f(s.rule.y, change(s.rule.y)), loose);
  return select(along, own, s.rule.x < 1e29);
}

/// How much a number changes from one pixel to the next.
fn change(x: f32) -> f32 {
  return length(vec2f(dpdx(x), dpdy(x)));
}
