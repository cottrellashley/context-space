// Takes the small lumps out of the surface, so that a line runs over it as a hand would draw it.
@group(1) @binding(0) var rough: texture_2d<f32>;
@group(1) @binding(1) var outSkin: texture_storage_2d<rgba16float, write>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = vec2i(textureDimensions(outSkin)); let at = vec2i(id.xy); if (any(at >= n)) { return; }
  let wide = vec2f(0.028 * f32(n.x) / (S.volume.y - S.volume.x), 0.075 * f32(n.y) / TAU) / 2.0; var s = vec4f(0.0); var ws = 0.0;      // half a step of the blur, the same whatever the grid
  for (var y = -4; y <= 4; y++) { for (var x = -3; x <= 3; x++) { let w = exp(-0.5 * (f32(x * x) / 2.6 + f32(y * y) / 4.5)); let uv = (vec2f(at) + 0.5 + vec2f(f32(x), f32(y)) * max(wide, vec2f(0.5))) / vec2f(n); s += w * textureSampleLevel(rough, pol3, uv, 0.0); ws += w; } }
  textureStore(outSkin, at, s / ws);
}
