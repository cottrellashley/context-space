// The ground of a globe. In front of this stand the words of the contract, the form, `room`, `thing`, `cells`, `maps`, `layers`
// and `pen`.
//
// The globe is drawn in cells of one size, each a net of small squares. The net is laid on the ball, or on the page, or
// somewhere between the two, and then lifted to the height that the form gives. What is finer than the net is still seen,
// because every pixel asks for its own slope.

/// How many squares a cell is wide.
const NET: i32 = 64;
/// There is one more row round it that is folded down, so that light never shows between two cells.
const ROW: u32 = 67u;

/// Where a spot of the cell lies at a height of 0.
struct Lies {
  /// On the ball, in metres from the middle of the cell.
  ball: vec3f,
  /// On the plan, from there.
  plan: vec2f,
  up: vec3f,
  by: mat2x2f,
}

fn lies_at(spot: vec2f) -> Lies {
  let u = spot * 2.0 - 1.0;
  let x = vec4f(1.0, u.x, u.x * u.x, u.x * u.x * u.x);
  let y = vec4f(1.0, u.y, u.y * u.y, u.y * u.y * u.y);
  let dx = vec4f(0.0, 1.0, 2.0 * u.x, 3.0 * u.x * u.x);
  let dy = vec4f(0.0, 1.0, 2.0 * u.y, 3.0 * u.y * u.y);
  var at = vec4f(0.0);
  var right = vec3f(0.0);
  var ahead = vec3f(0.0);
  var south = 0.0;
  for (var l = 0; l < 4; l++) {
    let row = mat4x4f(
      patches[cell_].ball[l * 4], patches[cell_].ball[l * 4 + 1], patches[cell_].ball[l * 4 + 2], patches[cell_].ball[l * 4 + 3],
    );
    let along = row * x;
    at += along * y[l];
    right += (row * dx).xyz * y[l];
    ahead += along.xyz * dy[l];
    south += dot(patches[cell_].plan[l], x) * y[l];
  }
  var o: Lies;
  o.ball = at.xyz;
  o.plan = vec2f(at.w, south);
  o.up = up_from(o.ball);
  // how far the spot moves on the cell for a metre to the east and one to the north
  let east = east_of(o.up);
  let north = cross(o.up, east);
  let m = 2.0 * vec4f(dot(right, east), dot(ahead, east), dot(right, north), dot(ahead, north));
  o.by = mat2x2f(m.w, -m.z, -m.y, m.x) * (1.0 / (m.x * m.w - m.y * m.z));
  return o;
}

/// Straight up at a spot that lies so far from the middle of the cell.
fn up_from(ball: vec3f) -> vec3f {
  return normalize((patches[cell_].middle + ball) * vec3f(1.0, 1.0, patches[cell_].round_));
}
fn east_of(up: vec3f) -> vec3f {
  let way = vec3f(-up.y, up.x, 0.0);
  return select(vec3f(0.0, 1.0, 0.0), normalize(way), dot(way, way) > 1e-14);
}

/// So many metres above a spot, in the room.
fn ground_in_room(l: Lies, high: f32) -> vec3f {
  let flat_ = patches[cell_].flat_;
  var at = vec3f(0.0);
  if (flat_ < 1.0) {
    let m = its.thing.out_;
    let v = l.ball + l.up * high;
    at = patches[cell_].at + vec3f(dot(m[0].xyz, v), dot(m[1].xyz, v), dot(m[2].xyz, v));
  }
  if (flat_ > 0.0) {
    let larger = patches[cell_].true_ / max(length(l.up.xy), 0.03);
    let page = vec3f(patches[cell_].page + l.plan * vec2f(1.0, -1.0) * patches[cell_].wide, (high * larger - room.base) / room.metres);
    at = mix(at, page, flat_);
  }
  return at;
}
/// A direction in the axes of the globe, told in those of the room.
fn faced_in_room(n: vec3f, up: vec3f) -> vec3f {
  let flat_ = patches[cell_].flat_;
  let east = east_of(up);
  let page = vec3f(dot(n, east), dot(n, cross(up, east)), dot(n, up));
  return normalize(mix(turned_to_room(n), page, flat_));
}

/// How many metres of the ground lie under a pixel. On ground that is seen at a slant it is more, though not by all of it,
/// because it is only more one way.
fn step_at(r: vec3f, up: vec3f) -> f32 {
  let slant = max(abs(dot(faced_in_room(up, up), eye_from(r))), 0.05);
  return width_at(r) * room.metres * pow(slant, -0.75);
}

/// What the form is told about a spot.
fn spot_of(spot: vec2f, ball: vec3f, up: vec3f, step: f32) -> Ground {
  var at: Ground;
  at.up = up;
  at.lon = degrees(atan2(up.y, up.x));
  at.lat = degrees(atan2(up.z, length(up.xy)));
  let metres = patches[cell_].metres + ball;
  at.metres = metres - floor(metres / 8192.0) * 8192.0;
  at.step = step;
  at.spot = spot;
  at.normal = up;
  return at;
}

fn beside(at: Ground, east: f32, north: f32) -> Ground {
  let e = east_of(at.up);
  let way = e * east + cross(at.up, e) * north;
  var o = at;
  o.up = normalize(at.up + way / length(patches[cell_].middle));
  o.lon = degrees(atan2(o.up.y, o.up.x));
  o.lat = degrees(atan2(o.up.z, length(o.up.xy)));
  o.metres = at.metres + way;
  o.spot = at.spot + by_ * vec2f(east, north);
  return o;
}

/// The slope from the heights at three spots that lie evenly round this one, for a form that does not give it.
fn slope_near(at: Ground) -> vec2f {
  let r = 0.6 * at.step;
  let a = height(beside(at, 0.0, r));
  let b = height(beside(at, -0.866025 * r, -0.5 * r));
  let c = height(beside(at, 0.866025 * r, -0.5 * r));
  return vec2f((c - b) / 1.732051, (2.0 * a - b - c) / 3.0) / r;
}

struct OnGround {
  @builtin(position) screen: vec4f,
  @location(0) spot: vec2f,
  @location(1) ball: vec3f,
  @location(2) at: vec3f,
  @location(3) by: vec4f,
  @location(4) @interpolate(flat) cell: u32,
}

/// A corner of the net, lifted to its height.
fn corner_at(i: u32, cell: u32) -> OnGround {
  begin();
  cell_ = cell;
  let ij = vec2i(vec2u(i % ROW, i / ROW)) - 1;
  let on = clamp(ij, vec2i(0), vec2i(NET));
  var o: OnGround;
  o.spot = vec2f(on) / f32(NET);
  let l = lies_at(o.spot);
  by_ = l.by;
  let step = step_at(ground_in_room(l, 0.0), l.up) * 256.0 / f32(NET);
  var high = height(spot_of(o.spot, l.ball, l.up, step));
  if (any(ij != on)) { high -= patches[cell_].fold; }
  o.ball = l.ball;
  o.at = ground_in_room(l, high);
  o.by = vec4f(l.by[0], l.by[1]);
  o.cell = cell;
  return o;
}

@vertex fn ground_corner(@builtin(vertex_index) i: u32, @builtin(instance_index) cell: u32) -> OnGround {
  var o = corner_at(i, cell);
  o.screen = room.clip * vec4f(o.at, 1.0);
  return o;
}
/// The same ground, as the lamp sees it.
@vertex fn ground_shade(@builtin(vertex_index) i: u32, @builtin(instance_index) cell: u32) -> @builtin(position) vec4f {
  let at = room.shade[SHADE] * vec4f(corner_at(i, cell).at, 1.0);
  return vec4f(at.xy, clamp(at.z, 0.0, 1.0), 1.0);
}

fn asked_at(v: OnGround) -> Ground {
  begin();
  cell_ = v.cell;
  by_ = mat2x2f(v.by.xy, v.by.zw);
  let up = up_from(v.ball);
  var at = spot_of(v.spot, v.ball, up, step_at(v.at, up));
  at.height = height(at);
  let s = slope(at);
  let east = east_of(up);
  at.normal = normalize(up - east * s.x - cross(up, east) * s.y);
  return at;
}

/// To the screen.
@fragment fn ground_seen(v: OnGround) -> Layers {
  let at = asked_at(v);
  let s = ground(at);
  let loose = drift(v.screen.xy);
  let slanted = dot(patches[cell_].middle + v.ball, SLANTED);
  let level = level_lines(
    vec2f(at.height, change(at.height)), vec2f(slanted, change(slanted)),
    level_of(vec3f(0.0, 0.0, dot(at.normal, at.up))), loose,
  );
  let own = own_lines(vec2f(s.rule.x, change(s.rule.x)), vec2f(s.rule.y, change(s.rule.y)), loose);
  let line = select(select(level, own, s.rule.x < 1e29), NO_LINE, s.hand == BARE);
  var o: Layers;
  o.colour = vec4f(s.colour, s.open);
  o.face = folded(faced_in_room(s.normal, at.up));
  o.ink = vec4f(line, 0.0, s.made);
  o.what = named(its.thing.number, s.part, s.hand, s.rough, grey(s.through), 1.0, false);
  return o;
}

/// To a plate.
@fragment fn ground_kept(v: OnGround) -> Raw {
  let at = asked_at(v);
  let s = ground(at);
  var o: Raw;
  o.colour = vec4f(s.colour, s.open);
  o.face = folded(faced_in_room(s.normal, at.up));
  o.what = named(its.thing.number, s.part, s.hand, s.rough, grey(s.through), 1.0, true);
  o.high = v.at.z * room.metres + room.base;
  o.made = vec2f(s.made, its.thing.turn);
  o.rule = ruling(s.rule, dpdx(s.rule), dpdy(s.rule));
  return o;
}

fn change(x: f32) -> f32 {
  return length(vec2f(dpdx(x), dpdy(x)));
}
