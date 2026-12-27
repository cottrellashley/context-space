// What the pen has to know of every pixel. Everything that is drawn is first laid down here, whether it comes from a model
// or from a plate that was made before. Light and ink are added once, over all of it.

struct Layers {
  /// The colour without any light, and how open the spot is to the sky.
  @location(0) colour: vec4f,
  /// Which way it faces.
  @location(1) face: vec2f,
  /// The line of the pen that is nearest to it, in two numbers (see `told`), how much of an outline there is, and how far the
  /// spot has come to be.
  @location(2) ink: vec4f,
  /// What it is: see `named`.
  @location(3) what: u32,
}

/// The same for a dot of a plate, before anyone has looked for its outlines. It says nothing about ink, because a plate is
/// looked at from many heights, and lines are as broad on the screen from all of them.
struct Raw {
  @location(0) colour: vec4f,
  @location(1) face: vec2f,
  @location(2) what: u32,
  /// Metres above the sea.
  @location(3) high: f32,
  /// How far it has come to be, and when it changes while one date gives way to the next.
  @location(4) made: vec2f,
  /// Along what the lines run: see `ruling`.
  @location(5) rule: vec4u,
}

/// The number of the thing and of its part, the hand that draws it, how rough it is, how much light comes through it, how much
/// of the Sun reaches it past what is not in the picture of the shade, and whether its outline is known already.
fn named(number: u32, part: u32, hand: u32, rough: f32, through: f32, lit: f32, lined: bool) -> u32 {
  // things that lie side by side almost never get the same number, and nor do two parts of one thing. No thing gets 0, which
  // is nothing at all
  let mixed_ = part * 0x9e3779b1u;
  return ((number % 63u + 1u) << 26u) | (((mixed_ ^ (mixed_ >> 11u)) >> 6u) & 0x3ff0000u) | (hand & 7u)
    | (sixteenth(rough) << 3u) | (sixteenth(through) << 7u) | (sixteenth(lit) << 11u) | (select(0u, 1u, lined) << 15u);
}
/// The hand of what glows. It has all its light already, and `colour` holds that and not what the thing is made of.
const GLOWS = 7u;

/// Any light in four numbers of 8 bits: its colour, and how strong it is in doublings. `odd` is a number from 0 to 1 of the
/// pixel's own, so that no steps are seen.
fn light_in(light: vec3f, odd: f32) -> vec4f {
  let most = max(max(light.r, light.g), max(light.b, 1e-6));
  return vec4f(light / most, (log2(most) + 14.0) / 28.0 + (odd - 0.5) / 255.0);
}
fn light_out(v: vec4f) -> vec3f { return v.rgb * exp2(v.a * 28.0 - 14.0); }

fn sixteenth(x: f32) -> u32 { return u32(clamp(x, 0.0, 1.0) * 15.0 + 0.5); }
fn hand_of(what: u32) -> u32 { return what & 7u; }
fn rough_of(what: u32) -> f32 { return f32((what >> 3u) & 15u) / 15.0; }
fn through_of(what: u32) -> f32 { return f32((what >> 7u) & 15u) / 15.0; }
fn lit_of(what: u32) -> f32 { return f32((what >> 11u) & 15u) / 15.0; }
fn is_lined(what: u32) -> bool { return (what & 0x8000u) != 0u; }
/// The thing and its part in one number, and the thing alone.
fn number_of(what: u32) -> u32 { return what >> 16u; }
fn thing_of(what: u32) -> u32 { return what >> 26u; }
