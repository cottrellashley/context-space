// The great impact, from the particles of moments/earth-birth/bake/impact.cpp. Lengths are in radii of the Earth; light is
// scene-linear, with white chalk in today's sunlight as 1.
const TAU = 6.28318530718; const NEAR = 0.02;
struct World {
  viewProj: mat4x4f, right: vec4f, up: vec4f, fwd: vec4f, eye: vec4f,
  size: vec4f,                                  // width, height, and one over each
  sun: vec4f,                                   // the way to the Sun, and how strong it shines
  show: vec4f,                                  // exposure, seconds of show, how fresh the spray is, how much of the rock's own lines is drawn
  pen: vec4f, pen2: vec4f,                      // as in the disc: apart, thin, thick, how many strokes; tones, how sharply they part, wash, -
  here: vec4f,                                  // the middle of the Earth, and 1 once it glows all the way round
  bit: vec4f,                                   // the weight of one particle in Earths, ln-scale of the places, -, -
  many: vec4u,                                  // particles, moments
  far: vec4f,                                   // the way the Earth goes round the Sun, and how strongly its path and its mark are drawn
  quiet: array<vec4f, 2>,
  base: array<vec4i, 3>,                        // for each of nine points along a path: the first of the four moments it lies between
  mix_: array<vec4f, 9>,                        // and how much each of the four counts
  drift: array<vec4f, 9>,                       // where the thing that is looked at was then, against where it is now
  shift: vec4f,                                 // before the first kept moment: how much farther off the smaller world still was
};
@group(0) @binding(0) var<uniform> W: World;
@group(0) @binding(1) var lin: sampler;
@group(0) @binding(2) var<storage, read> bits: array<array<u32, 3>>;
@group(0) @binding(3) var<storage, read> first: array<u32>;                       // where each bit of rock lay on its own world before they met

fn contrast() -> vec2f { return vec2f(1.4, 1.45); }
fn sat(x: f32) -> f32 { return clamp(x, 0.0, 1.0); }
fn hash(n: u32) -> f32 { var v = n * 747796405u + 2891336453u; v = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u; return f32(((v >> 22u) ^ v) >> 8u) / 16777216.0; }
fn wide(v: vec3f) -> vec3f { let a = v * W.bit.y; return (exp(a) - exp(-a)) * 0.5; }
fn placeOf(b: array<u32, 3>) -> vec3f { return wide(vec3f(unpack2x16snorm(b[0]), unpack2x16snorm(b[1]).x)); }
fn whereAt(i: u32, j: u32) -> vec3f { let k = W.base[j >> 2u][j & 3u]; let w = W.mix_[j]; var p = vec3f(0.0); for (var q = 0; q < 4; q++) { if (w[q] != 0.0) { p += w[q] * placeOf(bits[u32(clamp(k + q, 0, i32(W.many.y) - 1)) * W.many.x + i]); } } return p + W.shift.xyz * f32(first[i] >> 24u); }
struct Is { heat: f32, dense: f32, face: vec3f };
fn faceOf(b: u32) -> vec3f { if ((b & 255u) == 128u) { return vec3f(0.0); } let q = unpack4x8snorm(b).xy; var n = vec3f(q, 1.0 - abs(q.x) - abs(q.y)); if (n.z < 0.0) { n = vec3f((1.0 - abs(n.yx)) * select(vec2f(-1.0), vec2f(1.0), n.xy >= vec2f(0.0)), n.z); } return normalize(n); }
fn isNow(i: u32) -> Is {
  let k = W.base[1].x; let w = W.mix_[4]; let f = sat(w.z + w.w); let a = bits[u32(clamp(k + 1, 0, i32(W.many.y) - 1)) * W.many.x + i]; let b = bits[u32(clamp(k + 2, 0, i32(W.many.y) - 1)) * W.many.x + i];
  let h = mix(f32((a[1] >> 16u) & 255u), f32((b[1] >> 16u) & 255u), f); let d = mix(f32(a[1] >> 24u), f32(b[1] >> 24u), f);
  return Is(250.0 * exp2(h / 255.0 * 6.0), 0.02 * exp2(d / 255.0 * 20.0), mix(faceOf(a[2]), faceOf(b[2]), f));
}
fn clip(p: vec3f) -> vec4f { let c = W.viewProj * vec4f(p, 1.0); return vec4f(c.xy, NEAR, c.w); }      // nearer is greater
fn unit() -> f32 { return W.size.y / 900.0; }
fn room(uv: vec2f) -> f32 {
  var k = 1.0; for (var i = 0; i < 2; i++) { let q = W.quiet[i]; if (q.z <= 0.0) { continue; } let d = max(abs(uv - q.xy) - q.zw, vec2f(0.0)) * vec2f(W.size.x * W.size.w, 1.0); k = min(k, smoothstep(0.0, 0.11, length(d))); }
  return k;
}
fn blackbody(T: f32) -> vec3f { let a = 14387.77 / vec3f(0.610, 0.546, 0.460); return (exp(a / 5772.0) - 1.0) / (exp(a / max(T, 200.0)) - 1.0); }
// How hot rock looks from outside. Below the melting of its crust it only shows its sunlit side; above it, the glow is that of the
// skin, which cools as fast as it shines, and never that of the much hotter rock underneath.
fn skinHeat(T: f32) -> f32 { return mix(700.0, 1150.0 + 1250.0 * (1.0 - exp(-max(T - 2300.0, 0.0) / 3000.0)) + 300.0 * sat((T - 6000.0) / 10000.0), smoothstep(2300.0, 2700.0, T)); }
fn fire(T: f32) -> vec3f { return blackbody(T) * 14713.0; }
