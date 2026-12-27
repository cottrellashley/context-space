// What stands behind the dust: the clouds the Sun was born in.
@group(1) @binding(0) var sky: texture_cube<f32>;
@fragment fn fs(in: Full) -> @location(0) vec4f { return vec4f(textureSampleLevel(sky, lin, rayDir(in.uv, vec2f(0.0)), 0.0).rgb * S.jet.w, 1.0); }
