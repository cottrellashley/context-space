// The rim of each crater as one stroke of the pen, where no younger one has broken it.
struct V { @builtin(position) pos: vec4f, @location(0) @interpolate(linear) across: f32, @location(1) @interpolate(linear) half: f32, @location(2) @interpolate(linear) col: vec4f };
const ROUND = 48u; const MOON = 1737.4;
fn edge(a: f32, seed: f32, much: f32) -> f32 { return 1.0 + much * (0.5 * sin(a * 2.0 + seed * 1.7) + 0.4 * sin(a * 3.0 + seed * 2.9) + 0.35 * sin(a * 5.0 + seed * 4.1) + 0.25 * sin(a * 8.0 + seed * 0.7) + 0.18 * sin(a * 13.0 + seed * 3.3)); }
fn topmost(d: vec3f) -> u32 { let m = abs(d); var f = 0u; var uv = vec2f(0.0);      // which side of the cube, and where on it
  if (m.x >= m.y && m.x >= m.z) { f = select(1u, 0u, d.x > 0.0); uv = vec2f(select(d.z, -d.z, d.x > 0.0), -d.y) / m.x; } else if (m.y >= m.z) { f = select(3u, 2u, d.y > 0.0); uv = vec2f(d.x, select(-d.z, d.z, d.y > 0.0)) / m.y; } else { f = select(5u, 4u, d.z > 0.0); uv = vec2f(select(-d.x, d.x, d.z > 0.0), -d.y) / m.z; }
  let n = vec2f(textureDimensions(lasts)); return textureLoad(lasts, vec2u(clamp((uv * 0.5 + 0.5) * n, vec2f(0.0), n - 1.0)), f, 0).x; }
@group(1) @binding(0) var<storage, read> bySize: array<u32>;
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) j: u32) -> V {
  let n = bySize[j]; let none = V(vec4f(2.0, 2.0, 2.0, 1.0), 0.0, 0.0, vec4f(0.0)); if (f32(n) >= W.many.x) { return none; }
  let b = list[n]; let c = normalize(vec3f(unpack2x16snorm(b[0]), unpack2x16snorm(b[1]).x)); let D = 10.0 * exp(f32(b[1] >> 16u) / 65535.0 * log(300.0)); let kind = (b[3] >> 8u) & 3u; if (kind == 2u) { return none; } let seed = f32(b[3] & 255u); let R = D * 0.5 / MOON;
  let toward = W.eye.xyz - c; let facing = dot(normalize(toward), c); if (facing < -0.3) { return none; } let px = R / (W.up.w * length(toward)) * W.size.y * 0.5 / unit(); let seen = smoothstep(2.2, 5.0, px); if (seen <= 0.0) { return none; }
  let t = normalize(cross(select(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), abs(c.z) > 0.9), c)); let s = cross(c, t); let k = f32(i >> 1u) / f32(ROUND); let e = select(-1.0, 1.0, (i & 1u) == 1u); let a = k * TAU; let da = TAU / f32(ROUND) * 0.5; let much = select(0.035, 0.05, D > 250.0);
  let r = tan(R) * edge(a, seed, much); let out_ = t * cos(a) + s * sin(a); let d = normalize(c + out_ * r); let r2 = tan(R) * edge(a + da, seed, much); let d2 = normalize(c + (t * cos(a + da) + s * sin(a + da)) * r2);
  let whole = topmost(normalize(c + out_ * r * 0.985)); let mine = select(0.0, 1.0, whole <= n + 1u) * (1.0 - high(normalize(c + out_ * r)).y);
  let lift = 1.0 + high(d).x * W.show.x / MOON; let p = W.viewProj * vec4f(d * lift, 1.0); let q = W.viewProj * vec4f(d2 * lift, 1.0); let front = smoothstep(0.0, 0.10, dot(normalize(W.eye.xyz - d), d)); if (p.w <= 1e-5 || q.w <= 1e-5) { return none; }
  // the wall that faces the Sun is the far one: there the pen presses hardest
  let half = W.size.xy * 0.5; let at = p.xy / p.w; let way = (q.xy / q.w - at) * half; let dir = way / max(length(way), 1e-6); let low = dot(d, W.sun.xyz); let day = smoothstep(-0.02, 0.10, low); let sunny = max(dot(out_, normalize(W.sun.xyz - d * low)) * -1.0, 0.0); let grazing = 1.0 - 0.6 * smoothstep(0.2, 0.9, low);
  let w = (0.35 + 1.9 * sunny * grazing * smoothstep(3.0, 40.0, px)) * unit() * mine * front * day * seen; let g = w * 0.5 + 0.8; let free = mix(0.25, 1.0, room(at * vec2f(0.5, -0.5) + 0.5));
  return V(vec4f(at + vec2f(-dir.y, dir.x) * e * g / half, 0.0, 1.0), e * g, w * 0.5, vec4f(mix(vec3f(0.80, 0.90, 1.0), LINE, 0.4 + 0.6 * sunny), (0.30 + 0.65 * sunny) * free));
}
@fragment fn fs(v: V) -> @location(0) vec4f { let a = clamp(v.half + 0.5 - abs(v.across), 0.0, 1.0) * min(v.half * 2.0, 1.0) * v.col.a; return vec4f(v.col.rgb * a, a); }
