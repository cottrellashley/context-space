// A lens scatters a little of the light. Bright things get a soft wide glow, and no light is added.

@group(0) @binding(0) var source: texture_2d<f32>;
@group(0) @binding(1) var smooth_stop: sampler;
struct Full { @builtin(position) at: vec4f, @location(0) uv: vec2f }
@vertex fn whole(@builtin(vertex_index) i: u32) -> Full { let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y)); }
fn pick(uv: vec2f) -> vec3f { return min(textureSampleLevel(source, smooth_stop, uv, 0.0).rgb, vec3f(6e4)); }

@fragment fn down(v: Full) -> @location(0) vec4f {
  let t = 1.0 / vec2f(textureDimensions(source)); var s = pick(v.uv) * 0.125;
  for (var i = 0; i < 4; i++) { let d = vec2f(f32(i & 1) * 2.0 - 1.0, f32(i >> 1u) * 2.0 - 1.0); s += pick(v.uv + d * t) * 0.125; s += pick(v.uv + d * t * 2.0) * 0.03125; }
  s += (pick(v.uv + vec2f(2.0, 0.0) * t) + pick(v.uv - vec2f(2.0, 0.0) * t) + pick(v.uv + vec2f(0.0, 2.0) * t) + pick(v.uv - vec2f(0.0, 2.0) * t)) * 0.0625;
  return vec4f(s, 1.0);
}
@fragment fn up(v: Full) -> @location(0) vec4f {
  let t = 1.0 / vec2f(textureDimensions(source)); var s = pick(v.uv) * 0.25;
  for (var i = 0; i < 4; i++) { let d = vec2f(f32(i & 1) * 2.0 - 1.0, f32(i >> 1u) * 2.0 - 1.0); s += pick(v.uv + d * t) * 0.0625; }
  s += (pick(v.uv + vec2f(t.x, 0.0)) + pick(v.uv - vec2f(t.x, 0.0)) + pick(v.uv + vec2f(0.0, t.y)) + pick(v.uv - vec2f(0.0, t.y))) * 0.125;
  return vec4f(s, 1.0);
}
