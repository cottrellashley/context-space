// What the pen has to know of every pixel. Everything that is drawn is first laid down here, whether it comes from a model
// or from a picture that was made beforehand. Light and ink are added once, over all of it.

struct Layers {
  /// The colour without any light, and how open the spot is to the sky.
  @location(0) colour: vec4f,
  /// Which way it faces.
  @location(1) face: vec2f,
  /// How dark it has to be before the pen leaves ink here, how uneven the wash is, how much colour is laid down already,
  /// and how much of the Sun reaches it past what is not in the picture of the shade.
  @location(2) ink: vec4f,
  /// What it is: see `named`.
  @location(3) what: u32,
}

/// The number of the thing and of its part, the hand that draws it, how rough it is, how much light comes through it, and
/// whether it is its own shade already.
fn named(number: u32, part: u32, hand: u32, rough: f32, through: f32, shaded: bool) -> u32 {
  // one number for both, which is almost never the same for two that lie side by side
  let mixed_ = (number * 0x9e3779b1u) ^ (part * 0x85ebca77u);
  return ((mixed_ ^ (mixed_ >> 15u)) << 16u) | (hand & 7u) | (u32(clamp(rough, 0.0, 1.0) * 31.0 + 0.5) << 3u)
    | (u32(clamp(through, 0.0, 1.0) * 15.0 + 0.5) << 8u) | (select(0u, 1u, shaded) << 12u);
}
/// The mark of what glows. It has all its light already, and `colour` holds that and not what the thing is made of.
const LIT = 0x2000u;

/// Any light in four numbers of 8 bits: its colour, and how strong it is in doublings. `odd` is a number from 0 to 1 of the
/// pixel's own, so that no steps are seen.
fn light_in(light: vec3f, odd: f32) -> vec4f {
  let most = max(max(light.r, light.g), max(light.b, 1e-6));
  return vec4f(light / most, (log2(most) + 14.0) / 28.0 + (odd - 0.5) / 255.0);
}
fn light_out(v: vec4f) -> vec3f { return v.rgb * exp2(v.a * 28.0 - 14.0); }

fn hand_of(what: u32) -> u32 { return what & 7u; }
fn rough_of(what: u32) -> f32 { return f32((what >> 3u) & 31u) / 31.0; }
fn through_of(what: u32) -> f32 { return f32((what >> 8u) & 15u) / 15.0; }
fn number_of(what: u32) -> u32 { return what >> 16u; }
