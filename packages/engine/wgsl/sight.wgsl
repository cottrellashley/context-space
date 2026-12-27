// Lines of sight, and what the gas has left of what lies along them.

/// How much still comes through at the second and at the third mark on a line of sight through gas.
const FIRST = 0.60;
const BACK = 0.15;
/// A mark that the line does not come to.
const NEVER = 6e4;

struct Ray { at: vec3f, toward: vec3f }
/// The line of sight through a spot of the picture. `uv` goes from 0 to 1, from the top left.
fn ray_at(uv: vec2f) -> Ray {
  let q = (uv * 2.0 - 1.0) * vec2f(1.0, -1.0);
  let mid = room.right * (q.x / room.wide) + room.up * (q.y / room.high);
  if (room.near > 0.0) {
    let from_ = -room.toward / room.near;
    return Ray(from_, normalize(mid - from_));
  }
  return Ray(mid - room.toward * 12.0, room.toward);
}
/// How far along its line of sight a place in the room is.
fn along_ray(p: vec3f) -> f32 {
  return select(dot(p, room.toward) + 12.0, length(p + room.toward / max(room.near, 1e-9)), room.near > 0.0);
}

/// How much of the light of something comes through the gas before it. `seen` is how much comes through all of the gas,
/// `marks` are those of its line of sight, and `far` is how far along it is.
fn left_at(seen: f32, marks: vec4f, far: f32) -> f32 {
  if (far <= marks.x) { return 1.0; }
  // between two marks, what is lost grows evenly with the distance
  var from_ = vec2f(marks.x, 0.0);
  let losses = vec3f(-log(FIRST), -log(BACK), -log(max(seen, 1e-4)));
  for (var i = 0; i < 3; i++) {
    let to_ = vec2f(marks[i + 1], losses[i]);
    if (to_.x >= NEVER) { continue; }
    if (far < to_.x) { return exp(-mix(from_.y, to_.y, (far - from_.x) / max(to_.x - from_.x, 1e-9))); }
    from_ = to_;
  }
  return seen;
}
