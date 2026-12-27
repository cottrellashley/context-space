// The near-real look: as a good camera would have taken it.

@group(1) @binding(0) var seen: texture_2d<f32>;
@group(1) @binding(1) var glow: texture_2d<f32>;

@fragment fn real(v: Full) -> @location(0) vec4f {
  if (F.look > 0.5) { return vec4f(pow(textureLoad(seen, vec2i(v.at.xy), 0).rgb, vec3f(1.0 / 2.2)), 1.0); }        // it is a drawing already
  let c = mix(textureLoad(seen, vec2i(v.at.xy), 0).rgb, textureSampleLevel(glow, smooth_stop, v.uv, 0.0).rgb, 0.035);
  let out = agx(c * exp2((F.exposure + 1.0))) + (chance(v.at.xy) - 0.5) / 255.0;
  return vec4f(out, 1.0);
}
