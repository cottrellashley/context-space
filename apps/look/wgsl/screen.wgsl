struct Full { @builtin(position) at: vec4f, @location(0) uv: vec2f }
@vertex fn whole(@builtin(vertex_index) i: u32) -> Full {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y));
}

/// The way from the eye through a spot of the screen.
fn way(uv: vec2f) -> vec3f {
  let c = F.unclip * vec4f(uv * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0), 0.5, 1.0); return normalize(c.xyz / c.w);
}
/// A point beside the eye, from its depth.
fn spot_at(uv: vec2f, z: f32) -> vec3f {
  let c = F.unclip * vec4f(uv * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0), z, 1.0); return c.xyz / c.w;
}

