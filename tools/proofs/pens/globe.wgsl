// The ground of a globe, for a form that says `ground`, as a solid ball. In front of this stand the form's own words and the
// row of its maps, `globe`: for each date, and for each of the 24 tiles of a level, a net of numbers. A number holds the
// height in 14 bits, two metres each, how much lava lies there in 4, and how long before that date the ground was last made anew
// in 14, a tenth of a million years each.
//
// Between two dates, a spot shows the new ground from the day on that it was made. A spot between four numbers asks each of
// them by itself, so what is mixed is always the ground of one moment.

const WIDE = 259u;
const TILES = 24u;

struct Spot { first: u32, part: vec2f }
/// Where a direction lies in the net of a date. The faces of the cube are those of `cell.ts`.
fn spot_of(d: vec3f) -> Spot {
  let a = abs(d);
  var face = 0u;
  var uv = vec2f(0.0);
  if (a.x >= a.y && a.x >= a.z) {
    face = select(3u, 0u, d.x > 0.0);
    uv = select(d.zy, d.yz, d.x > 0.0) / d.x;
  } else if (a.y >= a.z) {
    face = select(4u, 1u, d.y > 0.0);
    uv = select(vec2f(d.z, -d.x), vec2f(-d.x, d.z), d.y > 0.0) / d.y;
  } else {
    face = select(5u, 2u, d.z > 0.0);
    uv = select(vec2f(-d.y, -d.x), vec2f(-d.x, -d.y), d.z > 0.0) / d.z;
  }
  let s = 2.0 * select(1.0 - 0.5 * sqrt(1.0 - 3.0 * uv), 0.5 * sqrt(1.0 + 3.0 * uv), uv >= vec2f(0.0));
  let tile = min(vec2u(max(s, vec2f(0.0))), vec2u(1u));
  let at = clamp((s - vec2f(tile)) * 256.0, vec2f(0.0), vec2f(255.999)) + 1.0;
  let low = vec2u(at);
  return Spot(((face * 4u + tile.y * 2u + tile.x) * WIDE + low.y) * WIDE + low.x, at - vec2f(low));
}
const NET = TILES * WIDE * WIDE;

/// Height in metres, lava from 0 to 1, and how many million years ago the ground was last made anew.
fn told_at(d: vec3f) -> vec3f {
  let s = spot_of(d);
  var sum = vec3f(0.0);
  for (var i = 0u; i < 4u; i++) {
    let k = s.first + (i & 1u) + (i >> 1u) * WIDE;
    let old = globe(state.map_row * NET + k);
    let next = globe((state.map_row + 1u) * NET + k);
    let new_ago = f32(next >> 18u) * 0.1 - state.map_left;
    let is_new = new_ago >= 0.0;
    let is = select(old, next, is_new);
    let w = select(1.0 - s.part.x, s.part.x, (i & 1u) == 1u) * select(1.0 - s.part.y, s.part.y, i > 1u);
    sum += w * vec3f(f32(is & 0x3fffu) * 2.0 - 16384.0, f32((is >> 14u) & 15u) / 15.0,
      select(f32(old >> 18u) * 0.1 + state.map_gone, new_ago, is_new));
  }
  return sum;
}
fn rise(d: vec3f) -> f32 { return told_at(d).x; }
fn lava(d: vec3f) -> f32 { return told_at(d).y; }
fn rise_ago(d: vec3f) -> f32 { return told_at(d).z; }
