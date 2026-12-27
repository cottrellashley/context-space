// The Sun's sisters and the stars beyond, each a point of light spread over the least the picture can show.
struct Star { dir: vec3f, flux: f32, col: vec3f, pad: f32 };
@group(1) @binding(0) var<storage, read> stars: array<Star>;
struct V { @builtin(position) pos: vec4f, @location(0) q: vec2f, @location(1) col: vec3f };
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> V {
  let s = stars[i]; let c = vec2f(f32(v & 1u), f32(v >> 1u)) * 2.0 - 1.0; let rad = 2.2 * max(S.size.y / 1080.0, 1.0);
  let z = dot(s.dir, S.fwd.xyz); if (z < 0.05) { return V(vec4f(2.0, 2.0, 2.0, 1.0), c, vec3f(0.0)); }
  let p = vec2f(dot(s.dir, S.right.xyz) / (z * S.right.w), dot(s.dir, S.up.xyz) / (z * S.up.w));
  return V(vec4f(p + c * rad * 2.0 * S.size.zw - S.jitter.xy * S.size.zw * vec2f(2.0, -2.0), 0.0, 1.0), c, s.col * s.flux * S.jet.w / (rad * rad));
}
@fragment fn fs(v: V) -> @location(0) vec4f { let d = dot(v.q, v.q); let a = exp(-d * 4.5) - 0.0111; return vec4f(v.col * max(a, 0.0) * 1.6, 0.0); }
