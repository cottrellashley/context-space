// What stands behind and inside the dust: the young Sun, the planets, the clouds the Sun was born in.
@group(1) @binding(0) var sky: texture_cube<f32>;
@group(1) @binding(1) var noise: texture_3d<f32>;

fn ball(ro: vec3f, rd: vec3f, c: vec3f, R: f32) -> vec2f { let q = ro - c; let b = dot(q, rd); let k = length(q + rd * -b); return vec2f(k / R, -b); }
fn surface(n: vec3f, t: f32) -> f32 { let a = textureSampleLevel(noise, rep, n * 0.9 + vec3f(t * 0.004), 0.0); let b = textureSampleLevel(noise, rep, n * 3.1 + a.xyz * 0.12 - vec3f(t * 0.011), 0.0); return a.y * 0.5 + b.x * 0.35 + b.z * 0.35 + b.w * 0.2; }
@fragment fn fs(in: Full) -> @location(0) vec4f {
  let ro = S.eye.xyz; let rd = rayDir(in.uv, vec2f(0.0));
  var c = textureSampleLevel(sky, lin, rd, 0.0).rgb * S.jet.w;
  let px = S.up.w * 2.0 * S.size.w;
  // the Sun: larger, cooler and more spotted than today
  let q = ball(ro, rd, vec3f(0.0), S.sun.w);
  if (q.y > 0.0) {
    let w = px * q.y / S.sun.w;                                   // a pixel, in radii of the Sun
    let cover = sat((1.0 - q.x) / w + 0.5) * min(1.0, 1.0 / max(w * w * 0.25, 1.0));
    let mu = sqrt(max(1.0 - q.x * q.x, 0.0));
    var n = vec3f(0.0, 0.0, 1.0); let h = ro + rd * (q.y - mu * S.sun.w); n = normalize(h + vec3f(0.0, 0.0, 1e-9));
    let f = surface(n, S.clock.y) * smoothstep(0.7, 0.05, w); let spot = smoothstep(0.42, 0.62, textureSampleLevel(noise, rep, n * 0.33 + 0.21, 0.0).y + 0.25);
    let bright = S.sun.rgb / (PI * S.sun.w * S.sun.w) * (0.42 + 0.58 * mu) * exp(0.8 * f) * mix(1.0, 0.18, spot * smoothstep(0.7, 0.05, w));
    c = mix(c, bright * S.shape2.x * vec3f(1.12, 0.92, 0.62), cover);      // a little warmer than it was, or its glare would look grey
  }
  for (var i = 0; i < 5; i++) {
    let p = S.planets[i]; if (p.radius <= 0.0) { continue; }
    let b = ball(ro, rd, p.pos, p.radius); if (b.y <= 0.0) { continue; }
    let w = px * b.y / p.radius; let cover = sat((1.0 - b.x) / w + 0.5) * min(1.0, 1.0 / max(w * w * 0.25, 1.0));
    c = mix(c, vec3f(1.0, 0.42, 0.16) * p.glow / (PI * p.radius * p.radius) * pow(p.r * p.r, S.look.y), cover);
  }
  return vec4f(c, 1.0);
}
