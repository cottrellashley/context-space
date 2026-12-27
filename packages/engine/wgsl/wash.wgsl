// Lays the light of gas on the dark page, as a wash in a few tones. What lies behind it shows through.
struct Full {
  @builtin(position) at: vec4f,
  @location(0) uv: vec2f,
}
@vertex fn whole(@builtin(vertex_index) i: u32) -> Full {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y));
}
const NIGHT = vec3f(0.032, 0.038, 0.070);
fn in_steps(t: f32, n: f32) -> f32 {
  let x = t * n;
  let e = clamp(fwidth(x), 0.02, 0.5);
  return (floor(x) + smoothstep(0.5 - e, 0.5 + e, fract(x))) / n;
}
fn ramp(t: f32, warm: f32) -> vec3f {
  var w = array<vec3f, 6>(NIGHT, vec3f(0.095, 0.055, 0.105), vec3f(0.300, 0.115, 0.105), vec3f(0.700, 0.320, 0.120), vec3f(0.965, 0.690, 0.340), vec3f(1.0, 0.965, 0.870));
  var c = array<vec3f, 6>(NIGHT, vec3f(0.040, 0.070, 0.125), vec3f(0.085, 0.165, 0.235), vec3f(0.250, 0.400, 0.460), vec3f(0.680, 0.780, 0.770), vec3f(1.0, 0.965, 0.870));
  let x = clamp(t, 0.0, 0.9999) * 5.0;
  let i = u32(x);
  return mix(mix(c[i], c[i + 1u], fract(x)), mix(w[i], w[i + 1u], fract(x)), warm);
}
@fragment fn wash(in: Full) -> @location(0) vec4f {
  let gas = textureSampleLevel(gas_light, smooth_, in.uv, 0.0);
  let s = clamp(drawn_together(gas.rgb), vec3f(0.0), vec3f(1.0));
  let t = grey(s);
  let up = lifted(t);
  let tone = max(mix(up, in_steps(up, 9.0), 0.6) * 0.8, smoothstep(0.55, 0.95, t) * t);
  // the page itself is as dark as the darkest dust
  return vec4f(ramp(tone, warm_of(s)) - NIGHT * gas.a, gas.a);
}
