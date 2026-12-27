struct Full { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> Full { let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y)); }
fn rayDir(uv: vec2f, cell: vec2f) -> vec3f { let q = (uv + S.jitter.xy * cell) * 2.0 - 1.0; return normalize(S.fwd.xyz + S.right.xyz * S.right.w * q.x - S.up.xyz * S.up.w * q.y); }
