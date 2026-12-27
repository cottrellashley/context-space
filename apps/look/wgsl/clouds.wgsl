// The clouds, at half the size of the picture. They are laid over it with the air.

@group(1) @binding(0) var g_depth: texture_depth_2d;
struct Drift { @location(0) light: vec4f, @location(1) far: vec4f }

@fragment fn drift(v: Full) -> Drift {
  let z = textureLoad(g_depth, vec2i(v.at.xy) * 2, 0); var far = 1e9; if (z > 0.0) { let l = length(spot_at(v.uv, z)); if (l > 1500.0) { far = l; } }
  let c = clouds_look(F.eye + vec3f(0.0, 0.0, F.globe), way(v.uv), far, F.pixel * 2.0, chance(v.at.xy), 36, F.tune.y); return Drift(vec4f(c.light, c.through), vec4f(log2(max(c.far, 1.0)), c.through, 0.0, 1.0));
}
