// A world drawn whole: light from the side, a wash in a few tones, and lines ruled round it that rise and fall with the ground.
struct Globe {
  right: vec4f, up: vec4f, fwd: vec4f, eye: vec4f,      // the eye against the middle of the world, in radii of it
  size: vec4f, sun: vec4f, axis: vec4f,                 // axis: what the lines are ruled round; and how far the ground lifts them
  show: vec4f,                                          // how strongly the relief is drawn, seconds, lines apart, strength
  other: vec4f,                                         // the young Earth: where it is, and how large
  young: vec4f,                                         // how molten its surface is, how much steam and cloud lies over it, how much sea; and how the Moon itself still glows
  otherUp: vec4f,
  viewProj: mat4x4f, many: vec4f,                       // how many craters there are now; -
  quiet: array<vec4f, 2>,
  // one small blow, watched from close by: where it falls and how wide its crater gets; the first way across the ground there, and its seed;
  spot: vec4f, across: vec4f,
  // how far the hole has opened and deepened, both 0 to 1, whether there is one, seconds since the blow;
  dug: vec4f,
  // how much of the finer ground is shown, wide and close, how far the ground stands up, and whether it hides the round one
  near: vec4f,
};
const TAU = 6.28318530718;
@group(0) @binding(0) var<uniform> W: Globe;
@group(0) @binding(1) var lin: sampler;
@group(0) @binding(2) var ground: texture_cube<f32>;
@group(0) @binding(3) var<storage, read> list: array<array<u32, 4>>;
@group(0) @binding(4) var lasts: texture_2d_array<u32>;
@group(0) @binding(5) var wider: texture_2d<f32>;
@group(0) @binding(6) var closer: texture_2d<f32>;
const WIDER = 200.0; const CLOSER = 36.0;                 // half the width of each, in kilometres
fn unit() -> f32 { return W.size.y / 900.0; }
fn hash1(n: u32) -> f32 { var v = n * 747796405u + 2891336453u; v = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u; return f32(((v >> 22u) ^ v) >> 8u) / 16777216.0; }
fn room(uv: vec2f) -> f32 { var k = 1.0; for (var i = 0; i < 2; i++) { let q = W.quiet[i]; if (q.z <= 0.0) { continue; } let d = max(abs(uv - q.xy) - q.zw, vec2f(0.0)) * vec2f(W.size.x * W.size.w, 1.0); k = min(k, smoothstep(0.0, 0.11, length(d))); } return k; }
// How high the ground is, in kilometres, and how much of it is lava.
fn high(p: vec3f) -> vec2f {
  var g = textureSampleLevel(ground, lin, p, 0.0).xy; let up = dot(p, W.spot.xyz);
  if (W.near.w > 0.0 && up > 0.5) {
    let at = vec2f(dot(p, W.across.xyz), dot(p, cross(W.spot.xyz, W.across.xyz))) / up * MOON; let m = max(abs(at.x), abs(at.y));
    let k = W.near.x * smoothstep(WIDER, WIDER * 0.7, m); if (k > 0.0) { g = mix(g, textureSampleLevel(wider, lin, at / WIDER * 0.5 + 0.5, 0.0).xy, k); }
    let c = W.near.y * smoothstep(CLOSER, CLOSER * 0.7, m); if (c > 0.0) { g = mix(g, textureSampleLevel(closer, lin, at / CLOSER * 0.5 + 0.5, 0.0).xy, c); }
    let R = W.spot.w * 0.5 * W.dug.x; if (W.dug.z > 0.0 && m < R * 2.4) { let a = atan2(at.y, at.x); let r = length(at) / (R * edge(a, W.across.w, 0.035)); if (r < 1.9) { let h = crater(r, a, W.spot.w, W.across.w, false, 0.0); g = mix(g, vec2f(h.x * W.dug.y, 0.0), h.y); } }
  }
  let top = mix(-6.0, 2.0, g.y); let over = top - g.x; return vec2f(g.x + max(over, 0.0), smoothstep(0.0, 0.10, over) * smoothstep(0.0, 0.05, g.y)); }
fn look(uv: vec2f) -> vec3f { let q = uv * 2.0 - 1.0; return normalize(W.fwd.xyz + W.right.xyz * W.right.w * q.x - W.up.xyz * W.up.w * q.y); }
fn meet(v: vec3f) -> f32 { let e = W.eye.xyz; let b = dot(e, v); let c = dot(e, e) - 1.0; let d = b * b - c; if (d < 0.0) { return -1.0; } return -b - sqrt(d); }
