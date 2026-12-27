// One thing in the room. The engine writes this once for each thing that is drawn.

struct Thing {
  /// From its own space to the room, a row for each number that comes out.
  out_: array<vec4f, 3>,
  /// How wide 1 of its own space is in the room.
  scale: f32,
  /// How many metres that is.
  metres: f32,
  /// Its number in this picture.
  number: u32,
  /// When it changes while one date gives way to the next, from 0 to 1. No two things do it at once.
  turn: f32,
  now: Now,
  eye: Eye,
  lamp: Lamp,
}

struct Its {
  thing: Thing,
  state: State,
}
@group(1) @binding(0) var<uniform> its: Its;
var<private> state: State;

/// Lays out what the form reads. Every entry point calls it first.
fn begin() {
  now = its.thing.now;
  eye = its.thing.eye;
  lamp = its.thing.lamp;
  state = its.state;
}

fn to_room(p: vec3f) -> vec3f {
  let m = its.thing.out_;
  let v = vec4f(p, 1.0);
  return vec3f(dot(m[0], v), dot(m[1], v), dot(m[2], v));
}
/// The same for a direction.
fn turned_to_room(n: vec3f) -> vec3f {
  let m = its.thing.out_;
  return vec3f(dot(m[0].xyz, n), dot(m[1].xyz, n), dot(m[2].xyz, n)) / its.thing.scale;
}
fn from_room(d: vec3f) -> vec3f {
  let m = its.thing.out_;
  return (m[0].xyz * d.x + m[1].xyz * d.y + m[2].xyz * d.z) / its.thing.scale;
}
/// Where a point is on the screen. Divide the first two by the fourth: they are then from -1 to 1.
fn on_screen(p: vec3f) -> vec4f { return room.clip * vec4f(to_room(p), 1.0); }
