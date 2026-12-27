// Molten rock and spray, each bit as the path it takes in a few minutes.
@group(1) @binding(0) var face: texture_2d<f32>;
@group(1) @binding(1) var mark: texture_2d<f32>;
@group(1) @binding(2) var toned: texture_2d<f32>;
@group(1) @binding(3) var deep: texture_depth_2d;
struct V { @builtin(position) pos: vec4f, @location(0) @interpolate(linear) across: f32, @location(1) @interpolate(linear) half: f32, @location(2) @interpolate(linear) col: vec3f };
const NONE = vec4f(2.0, 2.0, 2.0, 1.0);
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) n0: u32) -> V {
  let i = n0 % W.many.x; let kid = n0 / W.many.x;
  let k = v >> 1u; let e = select(-1.0, 1.0, (v & 1u) == 1u); let s = isNow(i); let gone = V(NONE, 0.0, 0.0, vec3f(0.0)); let loose = 1.0 - smoothstep(300.0, 1500.0, s.dense);
  if (kid > 0u && loose < 0.5) { return gone; } let gap = pow(W.bit.x / (max(s.dense, 60.0) / 23095.0), 1.0 / 3.0);
  let aside = select(vec3f(0.0), (vec3f(hash(n0 + 11u), hash(n0 + 1013u), hash(n0 + 50021u)) - 0.5) * min(gap * 2.5, 0.5), kid > 0u);      // a loose bit stands for many, thrown about it
  if (hash(i) > mix(W.pen.w, 1.0, loose)) { return gone; }
  let mid = whereAt(i, 4u) + aside; let c = clip(mid); if (c.w <= NEAR) { return gone; } let at = c.xy / c.w * vec2f(0.5, -0.5) + 0.5; if (any(at < vec2f(-0.2)) || any(at > vec2f(1.2))) { return gone; }
  // only what lies on top is drawn
  let n = vec2f(textureDimensions(deep)); let z = NEAR / max(textureLoad(deep, clamp(vec2i(at * n), vec2i(0), vec2i(n) - 1), 0), 1e-6); let top = 1.0 - smoothstep(0.35, 0.9, (c.w - z) / min(gap, 0.12)); if (top <= 0.0) { return gone; }
  let g = textureSampleLevel(face, lin, at, 0.0).w; let still = select(0.0, smoothstep(0.80, 0.95, length(textureSampleLevel(mark, lin, at, 0.0).xyz) / max(g, 1e-4)), g > 0.05) * (1.0 - loose);
  let p = clip(whereAt(i, k) + aside - W.drift[k].xyz); let j = select(k + 1u, k - 1u, k == 8u); let r = clip(whereAt(i, j) + aside - W.drift[j].xyz); if (p.w <= NEAR || r.w <= NEAR) { return gone; }
  let half = W.size.xy * 0.5; let a = p.xy / p.w; var along = (r.xy / r.w - a) * half; if (k == 8u) { along = -along; } let l = length(along); let dir = along / max(l, 1e-5); let u = unit();
  let T = skinHeat(max(s.heat, mix(0.0, 3300.0, loose * smoothstep(2350.0, 2600.0, s.heat)))); let glow = smoothstep(800.0, 2300.0, T); let t = textureSampleLevel(toned, lin, a * vec2f(0.5, -0.5) + 0.5, 0.0).a; let free = mix(0.22, 1.0, room(at));
  let press = max(smoothstep(0.03, 0.9, t) * (1.0 - loose), glow * loose * 0.75) * free; let moving = smoothstep(0.35 * u, 1.4 * u, l);
  let w = mix(W.pen.y, W.pen.z, press) * u * pow(max(sin(3.14159 * f32(k) / 8.0), 0.0), 0.7) * (0.55 + 0.9 * hash(n0 + 77777u)) * top * (1.0 - still) * moving;
  let q = w * 0.5 + 0.8; let hot = mix(mix(vec3f(0.62, 0.82, 0.95), vec3f(1.0, 0.42, 0.16), smoothstep(0.0, 0.25, glow)), vec3f(1.0, 0.86, 0.60), smoothstep(0.35, 1.0, glow));
  return V(vec4f(a + vec2f(-dir.y, dir.x) * e * q / half, 0.0, 1.0), e * q, w * 0.5, mix(hot, vec3f(1.0, 0.94, 0.82), 0.55 * press) * (0.50 + 0.52 * press) * mix(0.45, 1.0, free));
}
@fragment fn fs(v: V) -> @location(0) vec4f { let a = clamp(v.half + 0.5 - abs(v.across), 0.0, 1.0) * min(v.half * 2.0, 1.0); return vec4f(v.col * a, a); }
