// The near-real look: as a good camera would have taken it.

@group(1) @binding(0) var seen: texture_2d<f32>;
@group(1) @binding(1) var glow: texture_2d<f32>;

/// Bring any brightness into what a screen can show, and keep the colours true while it does so. This is AgX by Troy
/// Sobotka, with the curve fitted by Benjamin Wrensch, and a little more contrast.
fn agx(c: vec3f) -> vec3f {
  let into = mat3x3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  let back = mat3x3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  let x = clamp((log2(max(into * c, vec3f(1e-10))) + 12.47393) / 16.5, vec3f(0.0), vec3f(1.0)); let x2 = x * x; let x4 = x2 * x2;
  var v = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
  let grey_ = dot(v, vec3f(0.2126, 0.7152, 0.0722)); v = pow(max(v, vec3f(0.0)), vec3f(1.22)); v = mix(vec3f(dot(v, vec3f(0.2126, 0.7152, 0.0722))), v, 1.22);
  return max(back * v, vec3f(0.0));
}

@fragment fn real(v: Full) -> @location(0) vec4f {
  let c = mix(textureLoad(seen, vec2i(v.at.xy), 0).rgb, textureSampleLevel(glow, smooth_stop, v.uv, 0.0).rgb, 0.035);
  let out = agx(c * exp2((F.exposure + 1.0))) + (chance(v.at.xy) - 0.5) / 255.0;
  return vec4f(out, 1.0);
}
