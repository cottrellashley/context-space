// Shared by every pass. Lengths are in astronomical units, light is scene-linear Rec. 709,
// and 1.0 is the light of today's Sun at the distance of the Earth.

const PI = 3.14159265359;
const TAU = 6.28318530718;

struct Planet { r: f32, phase: f32, stage: f32, glow: f32, pos: vec3f, radius: f32, arc: f32, a: f32, b: f32, c: f32 };      // arc: turns covered in this picture

struct State {
  viewProj: mat4x4f, prevViewProj: mat4x4f,
  right: vec4f, up: vec4f, fwd: vec4f,          // the camera's axes; right and up carry the half-size of the picture
  eye: vec4f,                                   // where the camera is, relative to the Sun
  size: vec4f,                                  // width, height, and one over each
  jitter: vec4f,                                // sub-pixel shift, picture number, how much of the past to keep
  // the date
  clock: vec4f,                                 // million years since the first solids; seconds of show; -, -
  // the young Sun
  sun: vec4f,                                   // colour times brightness, radius
  // the disc
  disc: vec4f,                                  // fine dust, pebbles, thickness at 1 au, how it flares
  edge: vec4f,                                  // inner edge, outer edge, how sharp the inner is, the snow line
  volume: vec4f,                                // ln of the inner and outer radius of the grid, tallest z/r, opacity
  look: vec4f,                                  // exposure, how far the light's fall with distance is evened out, bloom, grain
  ext: vec4f,                                   // light of the hot neighbour: direction and strength
  extCol: vec4f,
  jet: vec4f,                                   // strength, length, spread; how bright the clouds behind are
  shape: vec4f,                                 // how ragged the dust is, haze over it, the pebbles' streaks, how red the dust is
  tone: vec4f,                                  // contrast, colour
  shape2: vec4f,                                // how far the Sun's own glare is let through
  edge2: vec4f,                                 // how much light is left after each bounce, and how much soaks in from the Sun and from the hot neighbour
  planets: array<Planet, 5>,
  turned: vec4f,                                // how far the frame of the ages has turned, and by how much since the last picture
  rings: array<vec4f, 36>,                      // three sets of eddies, and in each for every octave of radius: two ages, two seeds
  weight: array<vec4f, 12>,                     // how much of each set, and how fast they seem to go round against the date
  pen: vec4f,                                   // the drawn look: how far lines lie apart, least and greatest width, and 1 while the ages run past
  pen2: vec4f,                                  // how far lines draw together on crests; tones in the wash, how sharply they part, how strong it is
  ring: vec4f,                                  // the path of one world round the Sun: how far out, where it stands, how strongly path and world are drawn
  quiet: array<vec4f, 2>,                       // where there is writing on the picture: the middle and the half-size, from 0 to 1
};

@group(0) @binding(0) var<uniform> S: State;
@group(0) @binding(1) var lin: sampler;         // clamps
@group(0) @binding(2) var rep: sampler;         // repeats
@group(0) @binding(3) var pol: sampler;         // repeats round the disc, clamps along it
@group(0) @binding(4) var pol3: sampler;        // the same for volumes: ln r, angle, height
const TOP = 5.0;                                // the volume reaches five thicknesses above the middle

// Lines leave room for the writing, as they do round the title of an engraving. 1 where they run freely.
fn room(uv: vec2f) -> f32 {
  var k = 1.0; for (var i = 0; i < 2; i++) { let q = S.quiet[i]; if (q.z <= 0.0) { continue; } let d = max(abs(uv - q.xy) - q.zw, vec2f(0.0)) * vec2f(S.size.x * S.size.w, 1.0); k = min(k, smoothstep(0.0, 0.11, length(d))); }
  return k;
}
fn contrast() -> vec2f { return S.tone.xy; }
fn sat(x: f32) -> f32 { return clamp(x, 0.0, 1.0); }
fn hash1(p: vec3u) -> f32 {
  var v = p * vec3u(1664525u, 1013904223u, 1103515245u) + vec3u(1013904223u);
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> vec3u(16u);
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return f32(v.x >> 8u) / 16777216.0;
}
fn hash3(p: vec3u) -> vec3f {
  var v = p * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> vec3u(16u);
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return vec3f(v >> vec3u(8u)) / 16777216.0;
}
// Interleaved gradient noise, turned with the picture number so that pictures average out.
fn dither(p: vec2f, n: f32) -> f32 { let q = p + 5.588238 * (n % 64.0); return fract(52.9829189 * fract(dot(q, vec2f(0.06711056, 0.00583715)))); }

// A black body's colour at the same brightness scale as the Sun's surface, white at 5,772 K.
fn blackbody(T: f32) -> vec3f {
  let l = vec3f(0.610, 0.546, 0.460);           // micrometres, near the peaks of the three primaries
  let a = 14387.77 / l;
  return (exp(a / 5772.0) - 1.0) / (exp(a / max(T, 200.0)) - 1.0);
}
fn hg(c: f32, g: f32) -> f32 { let k = 1.0 + g * g - 2.0 * g * c; return (1.0 - g * g) / (4.0 * PI * k * sqrt(k)); }
