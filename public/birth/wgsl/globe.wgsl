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
};
const TAU = 6.28318530718;
@group(0) @binding(0) var<uniform> W: Globe;
@group(0) @binding(1) var lin: sampler;
@group(0) @binding(2) var ground: texture_cube<f32>;
@group(0) @binding(3) var<storage, read> list: array<array<u32, 4>>;
@group(0) @binding(4) var lasts: texture_2d_array<u32>;
fn unit() -> f32 { return W.size.y / 900.0; }
fn hash1(n: u32) -> f32 { var v = n * 747796405u + 2891336453u; v = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u; return f32(((v >> 22u) ^ v) >> 8u) / 16777216.0; }
fn room(uv: vec2f) -> f32 { var k = 1.0; for (var i = 0; i < 2; i++) { let q = W.quiet[i]; if (q.z <= 0.0) { continue; } let d = max(abs(uv - q.xy) - q.zw, vec2f(0.0)) * vec2f(W.size.x * W.size.w, 1.0); k = min(k, smoothstep(0.0, 0.11, length(d))); } return k; }
// How high the ground is, in kilometres, and how much of it is lava.
fn high(p: vec3f) -> vec2f { let g = textureSampleLevel(ground, lin, p, 0.0).xy; let top = mix(-6.0, 0.60, g.y); let over = top - g.x; return vec2f(g.x + max(over, 0.0), smoothstep(0.0, 0.10, over) * smoothstep(0.0, 0.05, g.y)); }
fn look(uv: vec2f) -> vec3f { let q = uv * 2.0 - 1.0; return normalize(W.fwd.xyz + W.right.xyz * W.right.w * q.x - W.up.xyz * W.up.w * q.y); }
fn meet(v: vec3f) -> f32 { let e = W.eye.xyz; let b = dot(e, v); let c = dot(e, e) - 1.0; let d = b * b - c; if (d < 0.0) { return -1.0; } return -b - sqrt(d); }
