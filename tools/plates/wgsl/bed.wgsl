// What every step of the baker shares: where the picture lies, the year, the light, and the ground that was measured.

struct Bake {
  corner: vec2f, dot: f32, year: f32,      // the lower left corner of the picture on the page, in metres, and the width of a dot
  size: vec2f, shake: vec2f,               // of the picture in dots, and how far this one is moved, in dots
  eye: vec3f, deep: f32,                   // from where the fineness of the ground is reckoned, and how deep the picture is
  middle: vec4f,                           // a spot that everything is measured from, so that the numbers stay small, and how tall a dot is
  sun: mat4x4f,                            // from there to the picture of what the light sees
  toward: vec4f,                           // the way to the light, and how wide a dot of that picture is
  step: vec4f,                             // which step of the day this is, how many there are, whether it counts the sky, how many ways
}
@group(0) @binding(0) var<uniform> B: Bake;
@group(0) @binding(1) var smooth_stop: sampler;
@group(0) @binding(2) var fine_stop: sampler;
@group(0) @binding(4) var heights: texture_2d_array<f32>;
@group(0) @binding(5) var colours: texture_2d_array<f32>;
@group(0) @binding(6) var shapes: texture_2d_array<f32>;
@group(0) @binding(12) var globe: texture_2d_array<f32>;

fn eased(a: f32, b: f32, x: f32) -> f32 { let t = clamp((x - a) / (b - a), 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
/// Near the place the ground is as good as flat.
fn turn(q: vec2f, n: vec3f) -> vec3f { return n; }

/// To the picture itself. It is larger than the plates by a few dots on each side.
fn to_picture(p: vec3f) -> vec4f {
  let at = on_page(p); let to = on_page(B.middle.xyz); let q = ((at.xy - B.corner) / vec2f(B.dot, B.middle.w) + B.shake) / B.size * 2.0 - 1.0; return vec4f(q, 0.5 + (at.z - to.z) / B.deep, 1.0);
}

struct Laid {
  @location(0) colour: vec4f,              // without light, and how open the thing itself says it is
  @location(1) normal: vec4f,              // and when it came, in years after the first of all years here
  @location(2) place: vec4f,               // metres from the middle, and what kind of thing it is
  @location(3) goes: vec2f,                // when it goes
}
const GROUND = 0.0; const STONE = 1.0; const PLANT = 2.0;
fn lay_down(s: Surface, p: vec3f, kind: f32, came: f32, goes: f32) -> Laid { return Laid(vec4f(s.colour, s.open), vec4f(s.normal, came), vec4f(p - B.middle.xyz, kind), vec2f(goes, 0.0)); }
