struct Full { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> Full { let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y)); }
fn washes(t: f32, many: f32) -> f32 { let f = t * many; let i = floor(f); return (i + smoothstep(0.30, 0.70, f - i)) / many; }
fn ruled(s: f32, grade: f32, much: f32, apart: f32) -> f32 {
  let level = log2(max(grade * apart, 1e-9)); let whole = floor(level); let part = level - whole; let size = exp2(whole + 1.0); let u = s / size; let g = max(grade / size, 1e-9);
  let away = 0.5 - abs(fract(u) - 0.5); let other = 0.5 - abs(fract(u + 0.5) - 0.5); let half = much * mix(1.0, 2.0, part) * apart * 0.25; let second = half * (1.0 - part);
  return max(clamp(half + 0.5 - away / g, 0.0, 1.0) * min(half * 2.0, 1.0), clamp(second + 0.5 - other / g, 0.0, 1.0) * min(second * 2.0, 1.0));
}
fn stars(uv: vec2f) -> vec3f {
  let v = look(uv); let m = abs(v); let ax = select(select(2u, 1u, m.y > m.z), 0u, m.x > max(m.y, m.z)); let s = array<vec3f, 3>(v.yzx, v.zxy, v.xyz)[ax]; let g = s.xy / abs(s.z) * 34.0; let c = floor(g);
  let id = u32(i32(c.x) + 64) + u32(i32(c.y) + 64) * 128u + (ax * 2u + select(0u, 1u, s.z > 0.0)) * 16384u; if (hash1(id) > 0.42) { return vec3f(0.0); } let at = vec2f(hash1(id + 100003u), hash1(id + 200003u)) * 0.8 + 0.1; let px = W.up.w * 2.0 * W.size.w * 34.0 * unit(); let big = 0.45 + 1.1 * pow(hash1(id + 300007u), 6.0);
  let far = length(g - c - at) / px; return mix(vec3f(0.72, 0.84, 1.0), vec3f(1.0, 0.82, 0.62), hash1(id + 400009u)) * clamp((big - far) * unit() + 0.5, 0.0, 1.0) * (0.35 + 0.6 * hash1(id + 500009u));
}
// What a line is ruled along: how far round from the axis, lifted by the ground under it.
fn along(p: vec3f, h: f32) -> f32 { return asin(clamp(dot(p, W.axis.xyz), -1.0, 1.0)) + W.axis.w * h; }
@fragment fn fs(in: Full) -> @location(0) vec4f {
  let v = look(in.uv); let u = unit(); let free = room(in.uv); let e = W.eye.xyz; let b = dot(e, v); let near = length(e - v * b); let px = W.up.w * 2.0 * W.size.w; let cover = clamp((1.0 - near) / (px * max(-b, 0.05)) + 0.5, 0.0, 1.0) * step(b, 0.0);
  var o = PAPER; if (cover < 1.0) { o += stars(in.uv) * free; }
  if (cover > 0.0) {
    let hit = meet(v); let t = select(hit, -b, hit < 0.0); let p = normalize(e + v * t); let sun = W.sun.xyz; let mu = max(dot(-v, p), 0.05);
    // the slope of the ground, over about as much of it as a pixel covers
    let foot = max(px * t * 1.2, 0.0011); let ax = normalize(cross(p, select(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), abs(p.z) > 0.9))); let ay = cross(p, ax); let g = high(p); let k = W.show.x / 1737.4;
    let gx = (high(normalize(p + ax * foot)).x - high(normalize(p - ax * foot)).x) * k / (2.0 * foot); let gy = (high(normalize(p + ay * foot)).x - high(normalize(p - ay * foot)).x) * k / (2.0 * foot); let n = normalize(p - ax * gx - ay * gy);
    // shadows: is there higher ground towards the Sun
    let low = dot(p, sun); var shade = 1.0; if (low > -0.12) { let lift = 1.0 + g.x * k + 0.0004; for (var i = 1; i < 14; i++) { let s = 0.0035 * f32(i) * (1.0 + 0.16 * f32(i)); let q = p * lift + sun * s; let l = length(q); shade = min(shade, 1.0 - smoothstep(-0.0005, 0.0012, 1.0 + high(q / l).x * k - l)); } }
    let mu0 = max(dot(n, sun), 0.0) * smoothstep(-0.02, 0.03, low + 0.02); let lit = mu0 / (mu0 + mu * 0.5 + 0.06) * 1.25 * shade * mix(1.0, 0.42, g.y); let tone = pow(clamp(lit, 0.0, 1.0), 0.75);
    var q = mix(tone, washes(tone, 7.0), 0.6); var c = ramp(min(q * 0.62, 0.62) * mix(0.55, 1.0, free), 0.32); let ink = mix(vec3f(0.80, 0.90, 1.0), LINE, smoothstep(0.1, 0.8, tone));
    // the lines
    let v1 = look(in.uv + vec2f(W.size.z, 0.0)); let v2 = look(in.uv + vec2f(0.0, W.size.w)); let t1 = meet(v1); let t2 = meet(v2); let s0 = along(p, g.x);
    if (t1 > 0.0 && t2 > 0.0) { let p1 = normalize(e + v1 * t1); let p2 = normalize(e + v2 * t2); let grade = max(length(vec2f(along(p1, high(p1).x), along(p2, high(p2).x)) - s0), 1e-6); let press = smoothstep(0.03, 0.85, tone) * free;
      c = mix(c, ink, ruled(s0 + 2.0, grade, 0.05 + 0.60 * press, W.show.z * u) * (0.25 + 0.75 * press) * W.show.w); }
    let rim = clamp(1.2 * u - abs(1.0 - near) / (px * -b), 0.0, 1.0); c = mix(c, ink, rim * (0.30 + 0.6 * tone)); o = mix(o, c, cover);
  }
  let dirt = (hash1(u32(in.pos.x) + u32(in.pos.y) * 8192u) - 0.5) * 0.010; return vec4f(max(o + dirt, vec3f(0.0)), 1.0);
}
