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
fn hand_of(what: u32) -> u32 { return what & 7u; }
fn rough_of(what: u32) -> f32 { return f32((what >> 3u) & 31u) / 31.0; }
fn through_of(what: u32) -> f32 { return f32((what >> 8u) & 15u) / 15.0; }
fn number_of(what: u32) -> u32 { return what >> 16u; }
