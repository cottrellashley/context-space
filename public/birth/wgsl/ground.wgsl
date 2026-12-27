// The Moon's ground from close by, standing up: rings of it round the spot where the blow falls, closer together near the middle.
// It is lit and ruled as the round Moon is, so that the one can take over from the other.
const RINGS = 520.0; const ROUND = 1024.0;
struct V { @builtin(position) pos: vec4f, @location(0) d: vec3f };
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) j: u32) -> V {
  let n = f32(j + (i & 1u)); let far = select(0.00002 * pow(68000.0, n / RINGS), 0.0, n == 0.0); let a = f32(i >> 1u) / ROUND * TAU; let s = cross(W.spot.xyz, W.across.xyz);
  let d = W.spot.xyz * cos(far) + (W.across.xyz * cos(a) + s * sin(a)) * sin(far); let p = W.viewProj * vec4f(d * (1.0 + high(d).x * W.near.z / MOON), 1.0); return V(vec4f(p.xy, 1e-5, p.w), d);
}
@fragment fn fs(in: V) -> @location(0) vec4f {
  let p = normalize(in.d); let g = high(p); let s0 = along(p, g.x); let grade = max(length(vec2f(dpdx(s0), dpdy(s0))), 1e-8); let wide = max(length(dpdx(p)), length(dpdy(p)));
  let u = unit(); let uv = in.pos.xy * W.size.zw; let free = room(uv); let e = W.eye.xyz - p * (1.0 + g.x * W.near.z / MOON); let v = -normalize(e); let sun = W.sun.xyz; let mu = max(dot(-v, p), 0.05);
  let foot = clamp(wide * 0.8, 0.00002, 0.02); let ax = W.across.xyz - p * dot(p, W.across.xyz); let t = normalize(ax); let b = cross(p, t); let k = W.show.x / MOON;
  let gx = (high(normalize(p + t * foot)).x - high(normalize(p - t * foot)).x) * k / (2.0 * foot); let gy = (high(normalize(p + b * foot)).x - high(normalize(p - b * foot)).x) * k / (2.0 * foot); let n = normalize(p - t * gx - b * gy);
  let low = dot(p, sun); var shade = 1.0; let lift = 1.0 + g.x * k + foot * 0.05; var s = max(foot * 1.2, 0.00005); for (var i = 0; i < 28; i++) { let q = p * lift + sun * s; let l = length(q); shade = min(shade, 1.0 - smoothstep(-0.15, 0.35, (1.0 + high(q / l).x * k - l) / (s * 0.12 + foot * 0.2))); s *= 1.23; if (s > 0.10) { break; } }
  let mu0 = max(dot(n, sun), 0.0) * smoothstep(-0.02, 0.03, low + 0.02); var lit = mu0 / (mu0 + mu * 0.5 + 0.06) * mix(1.25, 0.66, W.near.z) * shade * mix(1.0, 0.42, g.y);
  // what the blow itself lights up, the fresh ground it leaves, and the melted rock at the bottom of the hole
  let off = acos(clamp(dot(p, W.spot.xyz), -1.0, 1.0)) * MOON; let R = max(W.spot.w * 0.5 * W.dug.x, 0.02); let now = W.dug.w; let on = W.dug.z; let burst = on * exp(-max(now, 0.0) / 1.8); lit += burst * 1.6 * exp(-off / 11.0); lit *= 1.0 + 0.35 * on * smoothstep(3.2, 0.8, off / R);
  let melt = on * smoothstep(0.62, 0.10, off / R) * (0.35 + 0.65 * exp(-now / 16.0)) * (0.7 + 0.3 * noise(p * 9000.0)) * exp(-now / 900.0);
  let tone = max(pow(clamp(lit, 0.0, 1.0), 0.75), melt * 0.8); let warm = clamp(smoothstep(0.08, 0.45, melt) + burst * exp(-off / 5.0), 0.0, 1.0);
  let q = mix(tone, washes(tone, 7.0), 0.6); var c = ramp(min(q * 0.62, 0.62) * mix(0.55, 1.0, free), mix(0.32, 1.0, warm)); let ink = mix(mix(vec3f(0.80, 0.90, 1.0), LINE, smoothstep(0.1, 0.8, tone)), vec3f(1.0, 0.80, 0.46), warm * 0.8); let press = smoothstep(0.03, 0.85, tone) * free;
  c = mix(c, ink, ruled(s0 + 2.0, grade, 0.05 + 0.60 * press, W.show.z * u) * (0.25 + 0.75 * press) * W.show.w);
  // where the ground turns away from the eye, one more stroke
  let edgeOn = dot(-v, n); c = mix(c, ink, smoothstep(0.10, 0.02, edgeOn) * step(0.0, edgeOn) * 0.35 * (0.3 + 0.7 * tone));
  let dirt = (hash1(u32(in.pos.x) + u32(in.pos.y) * 8192u) - 0.5) * 0.010; return vec4f(max(c + dirt, vec3f(0.0)), 1.0);
}
