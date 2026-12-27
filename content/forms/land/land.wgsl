// The dry ground of the Earth, as it was at a date and in a season. The measured map says how high it lies. What grows on
// it, and what people have made of it, follows from the record.

fn height(at: Ground) -> f32 {
  let high = rise(at);
  if (high < 1.0 || at.step > 6.0) { return high; }
  let slope = lie_of(at).slope;
  let here = Ground(at.up, at.lon, at.lat, at.metres, at.step, high, at.up);
  return high + grown_at(here, cover_at(here, slope), slope).high;
}

fn leaves(at: Ground, g: Grown) -> Surface {
  let own = g.own;
  // tufts of needles, sprays of leaves
  let size = select(0.5, 0.25, g.kind == SCRUB);
  let tuft = grain(at.metres + own * 90.0, size, 0.7, at.step, 4);
  var colour = PINE;
  if (g.kind == OLIVES) { colour = OLIVE; }
  if (g.kind == SCRUB) {
    // evergreen shrubs, and between them low ones that are grey when it is dry
    colour = mix(BUSH, mix(vec3f(0.23, 0.205, 0.13), state.herbs * 0.8, 0.4), eased(0.45, 0.75, own.z));
  }
  colour *= vec3f(0.80, 0.86, 0.80) + vec3f(0.55, 0.36, 0.45) * own.y;
  colour *= 1.0 + 0.9 * tuft.high;
  let lean = tuft.slope - at.up * dot(tuft.slope, at.up);
  var s = plain(max(colour, vec3f(0.004)), normalize(g.normal - lean * 0.35));
  s.rough = 0.75;
  s.through = colour * 0.35;
  s.open = clamp(0.35 + 0.75 * eased(0.0, 0.55, g.deep) + 0.5 * tuft.high, 0.15, 1.0);
  s.hand = LEAVES;
  s.part = 1u + u32(own.x * 65535.0);
  return s;
}

/// Which colours the ground goes through where nobody sees single trees any more.
fn from_afar(kind: u32, soil: vec3f) -> vec3f {
  switch (kind) {
    case WOODS: { return mix(soil, PINE, 0.86); }
    case SCRUB: { return mix(mix(soil, state.herbs, 0.45), BUSH, 0.62); }
    case OLIVES: { return mix(mix(soil, state.herbs, 0.35), OLIVE, 0.42); }
    default: { return mix(soil, state.herbs, 0.55); }
  }
}

const PINE = vec3f(0.050, 0.085, 0.030);
const BUSH = vec3f(0.095, 0.115, 0.045);
const OLIVE = vec3f(0.170, 0.190, 0.115);
/// The red earth between the stones, the pale earth of the valleys, and the grey stone under both.
const RED = vec3f(0.300, 0.165, 0.090);
const PALE = vec3f(0.420, 0.335, 0.225);
const LIME = vec3f(0.460, 0.440, 0.400);

fn ground(at: Ground) -> Surface {
  let slope = lie_of(at).slope;
  let c = cover_at(at, slope);
  let g = grown_at(at, c, slope);
  if (g.high > 0.0) { return leaves(at, g); }
  let p = at.metres;
  let wide = grain(p, 64.0, 0.6, at.step, 6);
  let small = grain(p, 1.0, 0.62, at.step, 7);

  // the stone comes through where it is steep, and where there is little earth
  let thin = slope * 1.1 + wide.high * 0.5 + select(0.0, 0.22, c.kind == OPEN || c.kind == SCRUB);
  let rock = eased(0.42, 0.75, thin) * select(1.0, 0.0, c.kind == FIELDS || c.kind == OLIVES);
  let soil = mix(RED, PALE, eased(0.16, 0.02, slope + wide.high * 0.12)) * (1.0 + 0.30 * wide.high + 0.25 * small.high);
  var colour = soil;
  var rule = BY_HEIGHT;
  var rough = 0.95;
  // along the rows, and across them
  let e = dot(p, east_at(at));
  let n = dot(p, north_at(at));
  let across = e * -c.rows.y + n * c.rows.x;

  if (c.kind == FIELDS) {
    // half of the plots carried corn, and the other half rested, and the next year it was the other way round
    let corn = select(1.0 - state.odd, state.odd, c.own.x > 0.5);
    let stand = mix(soil, state.corn.rgb, state.corn.a * (0.9 + 0.2 * c.own.y));
    let rest = mix(soil, state.herbs, 0.45 * (0.6 + 0.8 * c.own.z));
    colour = mix(rest, stand, corn);
    // rows that the plough has left
    let row = 0.5 + 0.5 * sin(across * 6.2831853 / 0.9);
    colour *= 1.0 + 0.20 * (row - 0.5) * seen_at(0.9, at.step);
    // a wall of stones that were in the way, or a strip that nobody ploughs
    let strip = eased(1.3, 0.5, c.edge + small.high * 0.9);
    colour = mix(colour, mix(mix(soil, state.herbs, 0.7), LIME * 0.8, eased(0.62, 0.72, c.own.y)), strip * seen_at(2.4, at.step));
    rule = vec2f(across, e * c.rows.x + n * c.rows.y);
  } else {
    // herbs in tufts, thick in spring and dry in summer
    let tufts = eased(-0.10, 0.30, small.high + wide.high * 0.5) * (1.0 - rock);
    colour = mix(colour, state.herbs, tufts * select(0.65, 0.35, c.kind == OLIVES || c.kind == WOODS));
    // under pines lie needles
    if (c.kind == WOODS) { colour = mix(colour, vec3f(0.205, 0.120, 0.062), 0.60 * c.sure); }
    colour = mix(colour, LIME * (0.85 + 0.6 * small.high + 0.3 * wide.high), rock);
    if (c.kind == OLIVES) { rule = vec2f(across, BY_HEIGHT.y); }
    // from afar the trees and shrubs are a colour of the ground
    let lost = eased(1.5, 6.0, at.step);
    colour = mix(colour, from_afar(c.kind, soil) * (1.0 + 0.5 * wide.high), lost * mix(0.5, 1.0, c.sure) * (1.0 - 0.6 * rock));
  }
  // what the satellite sees is true for our own time only
  colour = mix(colour, tint(at).rgb, state.today * 0.6);

  var s = plain(max(colour, vec3f(0.004)), normalize(at.normal - (small.slope - at.up * dot(small.slope, at.up)) * mix(0.10, 0.30, rock)));
  s.rough = rough;
  s.open = clamp(0.95 + 0.35 * small.high, 0.4, 1.0);
  s.rule = rule;
  s.part = select(0u, 1u + u32(c.own.x * 65535.0), c.kind == FIELDS || c.kind == OLIVES);
  return s;
}
