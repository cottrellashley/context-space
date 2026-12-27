// The finer ground round one spot: what the round Moon has there, with small craters laid over it, too many and too small for the list.
struct Patch { spot: vec4f, across: vec4f, half: vec4f };            // half: half its width in kilometres; whether it starts from the round ground
@group(0) @binding(0) var<uniform> P: Patch;
@group(0) @binding(1) var<storage, read> items: array<vec4f>;        // where, in kilometres, how wide, and a seed whose fraction is how fresh
@group(0) @binding(2) var lin: sampler;
@group(0) @binding(3) var round_: texture_cube<f32>;
@group(0) @binding(4) var under: texture_2d<f32>;
struct U { @builtin(position) pos: vec4f, @location(0) at: vec2f };
@vertex fn vsBase(@builtin(vertex_index) i: u32) -> U { let q = vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0; return U(vec4f(q.x, -q.y, 0.0, 1.0), q * P.half.x); }
@fragment fn base(v: U) -> @location(0) vec4f {
  let a = vec4f(textureSampleLevel(round_, lin, normalize(P.spot.xyz + (P.across.xyz * v.at.x + cross(P.spot.xyz, P.across.xyz) * v.at.y) / MOON), 0.0).xy, 0.0, 1.0);
  return select(a, textureSampleLevel(under, lin, v.at / P.half.z * 0.5 + 0.5, 0.0), P.half.y == 0.0);
}
struct V { @builtin(position) pos: vec4f, @location(0) at: vec2f, @location(1) @interpolate(flat) c: vec4f };
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  let b = items[n]; let q = (vec2f(f32(i & 1u), f32(i >> 1u)) * 2.0 - 1.0) * b.z * 0.95; let at = (b.xy + q) / P.half.x; return V(vec4f(at.x, -at.y, 0.0, 1.0), q, vec4f(b.z, floor(b.w), fract(b.w), 0.0));
}
@fragment fn lay(v: V) -> @location(0) vec4f {
  let a = atan2(v.at.y, v.at.x); let r = length(v.at) / (v.c.x * 0.5 * edge(a, v.c.y, 0.035)); if (r > 1.9) { discard; } let h = crater(r, a, v.c.x, v.c.y, false, 0.0); let w = h.y * v.c.z; return vec4f(h.x * v.c.z * w, 0.0, 0.0, w);
}
