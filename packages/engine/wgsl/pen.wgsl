// Where a pen would go over a surface. The lines lie on the thing, and stay there while the view moves.
//
// A line runs along all spots where the `rule` of the surface is the same number. On the screen the lines are about
// `APART` apart. When the view comes closer they draw apart, and a new one grows between every two. So their number never
// jumps, and none of them ever moves.

/// The line that is nearest to a spot: how many pixels away it is, and how far it has grown, 0 to 1.
///
/// `s` is the rule at this spot, and `grade` how much it changes from one pixel to the next.
fn ruled(s: f32, grade: f32, sway: f32) -> vec2f {
  let level = log2(max(grade * APART * room.fine, 1e-30));
  let whole = floor(level);
  let size = exp2(whole + 1.0);
  let px = size / max(grade, 1e-30);
  // every second line is a young one
  let away = 0.5 - abs(fract(s / size + sway) - 0.5);
  let young = 1.0 - (level - whole);
  if (away * max(young, 1e-3) <= 0.5 - away) { return vec2f(away * px, 1.0); }
  return vec2f((0.5 - away) * px, young);
}

/// When there is a line: always, only in the shade, or only where it is darkest.
const ALWAYS = 0u;
const IN_SHADE = 1u;
const IN_DARK = 2u;

/// A line in two numbers from 0 to 1: how far away it is, and how far it has grown together with when there is one.
fn told(line: vec2f, much: f32, when: u32) -> vec2f {
  return vec2f(clamp(line.x / (APART * room.fine), 0.0, 1.0),
    (f32(when) * 64.0 + floor(clamp(line.y * much, 0.0, 1.0) * 63.0 + 0.5)) / 255.0);
}
const NO_LINE = vec2f(1.0, 0.0);

/// How much ink there is at a spot, from what was told of the line that is nearest to it. `dark` is how dark it is there, and
/// `press` how hard the pen is pressed: 1 on average.
fn ink_of(told_: vec2f, dark: f32, press: f32) -> f32 {
  let code = u32(told_.y * 255.0 + 0.5);
  let much = array(dark, 1.2 * dark - 0.28, 1.7 * dark - 0.95, 0.0)[code >> 6u] * f32(code & 63u) / 63.0;
  return stroke(told_.x * APART * room.fine, 0.33 * APART * room.fine * press * max(much, 0.0));
}
/// How much of a pixel lies under a stroke. `away` is how far its middle is from that of the stroke, and `half` half the width
/// of the stroke. A stroke that is finer than a pixel is a faint one.
fn stroke(away: f32, half: f32) -> f32 {
  return clamp(half - away + 0.5, 0.0, min(1.0, 2.0 * half));
}

/// Lines cross others only where it is darkest, and give way to them wherever the two meet.
fn crossed(first: vec2f, second: vec2f, when: u32) -> vec2f {
  if (first.x < 0.16 * APART * room.fine * first.y || first.x < second.x) { return told(first, 1.0, when); }
  return told(second, 1.0, IN_DARK);
}

/// A slant that lines take on level ground, where lines of one height would run apart.
const SLANTED = vec3f(0.9056, 0.3522, 0.2362);

/// Lines of one height. On level ground the slanted ones take over, but only in the shade, so that a shadow stands out on it.
/// Each measure comes with its change from one pixel to the next, and `level_` says how level the ground is.
fn level_lines(high: vec2f, slanted: vec2f, level_: f32, loose: vec4f) -> vec2f {
  let sway = sway_of(loose);
  let other = ruled(slanted.x, slanted.y, -sway);
  if (level_ > 0.5) { return told(other, 2.0 * level_ - 1.0, IN_SHADE); }
  var first = ruled(high.x, high.y, sway);
  first.y *= 1.0 - 2.0 * level_;
  return crossed(first, other, ALWAYS);
}

/// Lines along a rule that the surface gives, and those that cross them.
fn own_lines(first: vec2f, second: vec2f, loose: vec4f) -> vec2f {
  let sway = sway_of(loose);
  if (second.x > 1e29) { return told(ruled(first.x, first.y, sway), 1.0, ALWAYS); }
  return crossed(ruled(first.x, first.y, sway), ruled(second.x, second.y, -sway), ALWAYS);
}

/// No line is quite straight, and none is quite even.
fn sway_of(loose: vec4f) -> f32 { return 0.13 * loose.x; }
fn press_of(loose: vec4f) -> f32 { return 1.0 + 0.45 * loose.y; }

fn level_of(n: vec3f) -> f32 { return eased(0.86, 0.97, abs(n.z)); }

/// A rule in four numbers of 16 bits, for a dot of a plate. The rule may be any number, however large. A chip could not
/// keep all of it exactly enough, but the pen only needs to know where between two lines a dot lies. So whole rounds are left
/// out. A round is a power of two, and always many lines wide.
///
/// `right` and `down` say how much it changes from one dot to the next.
fn ruling(s: vec2f, right: vec2f, down: vec2f) -> vec4u {
  if (s.x > 1e29) { return vec4u(0u); }
  let a = ruling_of(s.x, vec2f(right.x, down.x));
  let b = ruling_of(s.y, vec2f(right.y, down.y));
  return vec4u(a.x, b.x, a.y, b.y);
}
fn ruling_of(s: f32, per: vec2f) -> vec2u {
  let grade = u32(clamp(round((log2(max(length(per), 1e-20)) + 20.0) * 8.0), 1.0, 255.0));
  let round_ = exp2(floor(f32(grade) / 8.0) - 12.0);
  let way = u32(round((atan2(per.y, per.x) / 6.283185 + 1.0) * 256.0)) & 255u;
  return vec2u(u32(floor(fract(s / round_) * 65536.0)) & 0xffffu, (grade << 8u) | way);
}
/// The rule so far from the middle of the dot, less whole rounds, and how much it changes from one dot to the next.
fn unruled(at: u32, how: u32, off: vec2f) -> vec2f {
  let grade = f32(how >> 8u) / 8.0;
  let per = exp2(grade - 20.0);
  let way = f32(how & 255u) / 256.0 * 6.283185;
  return vec2f((f32(at) + 0.5) / 65536.0 * exp2(floor(grade) - 12.0) + per * dot(vec2f(cos(way), sin(way)), off), per);
}
