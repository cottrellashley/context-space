@group(1) @binding(0) var<storage, read> strokes: array<Stroke>;
@group(1) @binding(1) var skin: texture_2d<f32>;
@group(1) @binding(2) var wash: texture_2d<f32>;
@group(1) @binding(3) var page: texture_2d<f32>;
struct V { @builtin(position) pos: vec4f, @location(0) @interpolate(linear) across: f32, @location(1) @interpolate(linear) half: f32, @location(2) @interpolate(linear) col: vec3f };
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  let s = strokes[n]; let k = f32(i >> 1u) / f32(SEGS); let e = select(-1.0, 1.0, (i & 1u) == 1u); let step = s.len / f32(SEGS); let phi = s.phi + (k - 0.5) * s.len;
  let p = clip(onSkin(skin, s.u, phi, s.side, s.lift)); let q = clip(onSkin(skin, s.u, phi + step * 0.5, s.side, s.lift));
  if (p.w <= 1e-6 || q.w <= 1e-6) { return V(vec4f(2.0, 2.0, 2.0, 1.0), 0.0, 0.0, vec3f(0.0)); }
  let half = S.size.xy * 0.5; let a = p.xy / p.w; let along = (q.xy / q.w - a) * half; let dir = along / max(length(along), 1e-6); let uv = a * vec2f(0.5, -0.5) + 0.5;
  // the light where the line runs decides how hard the pen is pressed
  let c = textureSampleLevel(page, lin, uv, 0.0); let t = c.a; let free = mix(0.22, 1.0, room(uv)); let press = smoothstep(0.03, 0.85, t) * free;
  let w = mix(S.pen.y, S.pen.z, pow(press, 1.15)) * unit() * pow(max(sin(PI * k), 0.0), 0.6) * s.wide * (0.7 + 0.6 * s.shade) * mix(0.5, 1.0, free) * smoothstep(0.015, 0.06, t);
  let r = w * 0.5 + 0.8; let at = a + vec2f(-dir.y, dir.x) * e * r / half;
  let warm = smoothstep(0.46, 0.68, c.r / max(c.r + c.b, 0.01)); let hue = mix(vec3f(0.62, 0.86, 1.0), vec3f(1.0, 0.66, 0.34), warm);
  return V(vec4f(at, 0.0, 1.0), e * r, w * 0.5, mix(hue, vec3f(1.0, 0.97, 0.90), 0.10 + 0.65 * press) * (0.50 + 0.52 * press) * mix(0.45, 1.0, free));
}
@fragment fn fs(v: V) -> @location(0) vec4f {
  let a = clamp(v.half + 0.5 - abs(v.across), 0.0, 1.0) * min(v.half * 2.0, 1.0); return vec4f(v.col * a, a);
}
