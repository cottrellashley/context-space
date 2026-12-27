// The page: the wash, and lines ruled round each world as an engraver would. They were level when the worlds were whole, and are
// carried by the rock from then on, so they show how it was dragged and stirred.
struct Full { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> Full { let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y)); }
@group(1) @binding(0) var face: texture_2d<f32>;
@group(1) @binding(1) var mark: texture_2d<f32>;
@group(1) @binding(2) var toned: texture_2d<f32>;
@group(1) @binding(3) var deep: texture_depth_2d;
fn ruled(s: f32, grade: f32, much: f32, apart: f32) -> f32 {      // after the drawn look of the Earth: lines where s is whole, about as far apart everywhere
  let level = log2(max(grade * apart, 1e-9)); let whole = floor(level); let part = level - whole; let size = exp2(whole + 1.0); let u = s / size; let g = max(grade / size, 1e-9);
  let away = 0.5 - abs(fract(u) - 0.5); let other = 0.5 - abs(fract(u + 0.5) - 0.5); let half = much * mix(1.0, 2.0, part) * apart * 0.25; let second = half * (1.0 - part);
  return max(clamp(half + 0.5 - away / g, 0.0, 1.0) * min(half * 2.0, 1.0), clamp(second + 0.5 - other / g, 0.0, 1.0) * min(second * 2.0, 1.0));
}
fn stars(uv: vec2f) -> vec3f {
  let q = uv * 2.0 - 1.0; let v = normalize(W.fwd.xyz + W.right.xyz * W.right.w * q.x - W.up.xyz * W.up.w * q.y); let m = abs(v); let ax = select(select(2u, 1u, m.y > m.z), 0u, m.x > max(m.y, m.z)); let s = array<vec3f, 3>(v.yzx, v.zxy, v.xyz)[ax]; let g = s.xy / abs(s.z) * 34.0; let c = floor(g);
  let id = u32(i32(c.x) + 64) + u32(i32(c.y) + 64) * 128u + (ax * 2u + select(0u, 1u, s.z > 0.0)) * 16384u; if (hash(id) > 0.42) { return vec3f(0.0); } let at = vec2f(hash(id + 100003u), hash(id + 200003u)) * 0.8 + 0.1; let px = W.up.w * 2.0 * W.size.w * 34.0 * unit(); let big = 0.45 + 1.1 * pow(hash(id + 300007u), 6.0);
  let far = length(g - c - at) / px; return mix(vec3f(0.72, 0.84, 1.0), vec3f(1.0, 0.82, 0.62), hash(id + 400009u)) * clamp((big - far) * unit() + 0.5, 0.0, 1.0) * (0.35 + 0.6 * hash(id + 500009u));
}
fn lat(uv: vec2f) -> vec2f { let k = textureSampleLevel(face, lin, uv, 0.0).w; let m = textureSampleLevel(mark, lin, uv, 0.0).xyz / max(k, 1e-4); return vec2f(dot(m, normalize(vec3f(0.25, -0.12, 1.0))), length(m)); }
// How far a spot of the picture lies outside the Earth's path round the Sun, in radii of the Earth, where it meets the plane of that path.
fn beyond(uv: vec2f) -> vec2f {
  let R = 23455.0; let q = uv * 2.0 - 1.0; let v = W.fwd.xyz + W.right.xyz * W.right.w * q.x - W.up.xyz * W.up.w * q.y; let n = cross(W.sun.xyz, W.far.xyz); let c = W.eye.xyz - W.here.xyz;
  let t = -dot(c, n) / dot(v, n); let at = c + v * t; let w = dot(at, at) - 2.0 * R * dot(at, W.sun.xyz); return vec2f(w / (sqrt(max(w + R * R, 0.0)) + R), t);
}
@fragment fn fs(in: Full) -> @location(0) vec4f {
  let t = textureSampleLevel(toned, lin, in.uv, 0.0); let free = room(in.uv); let q = mix(t.a, steps(t.a, W.pen2.x), W.pen2.y); let warm = max(smoothstep(0.44, 0.62, t.r / max(t.r + t.b, 0.01)), smoothstep(0.62, 0.80, t.a));
  let k = textureSampleLevel(face, lin, in.uv, 0.0).w; let cover = smoothstep(0.03, 0.25, k); let u = unit();
  var o = ramp(min(q * W.pen2.z, 0.70) * mix(0.55, 1.0, free), warm);      // the wash stops short of white, so that lines of light can still lie on it
  if (textureSampleLevel(face, lin, in.uv, 0.0).w < 0.03) { o = max(o, stars(in.uv) * free); } let ink = mix(mix(vec3f(0.66, 0.86, 0.98), vec3f(1.0, 0.70, 0.38), warm), LINE, 0.15 + 0.7 * t.a);
  if (cover > 0.0) {
    let e = 2.0 / vec2f(textureDimensions(face)); let l = lat(in.uv); let gx = (lat(in.uv + vec2f(e.x, 0.0)).x - lat(in.uv - vec2f(e.x, 0.0)).x); let gy = (lat(in.uv + vec2f(0.0, e.y)).x - lat(in.uv - vec2f(0.0, e.y)).x);
    let grade = max(length(vec2f(gx, gy)) / (2.0 * e.x * W.size.x), 1e-7); let T = 250.0 * exp2(textureSampleLevel(mark, lin, in.uv, 0.0).w / k * 6.0); let whole = smoothstep(0.80, 0.95, l.y) * (1.0 - smoothstep(2700.0, 3600.0, T)) * W.show.w;
    let press = smoothstep(0.02, 0.80, t.a) * free; o = mix(o, ink, ruled(l.x + 2.0, grade, 0.06 + 0.62 * press, 6.0 * u) * whole * cover * (0.35 + 0.65 * press));
  }
  // the outline, where one thing ends and another lies behind it
  let n = vec2f(textureDimensions(deep)); let at = vec2i(in.uv * n); let z = NEAR / max(textureLoad(deep, at, 0), 1e-6); var rim = 0.0; let r = max(i32(0.9 * u * n.y / W.size.y + 0.5), 1);
  for (var j = 0; j < 4; j++) { let g = array<vec2i, 4>(vec2i(1, 0), vec2i(0, 1), vec2i(-1, 0), vec2i(0, -1))[j] * r; let w = NEAR / max(textureLoad(deep, clamp(at + g, vec2i(0), vec2i(n) - 1), 0), 1e-6); rim = max(rim, smoothstep(0.22, 0.5, w - z)); }
  let f = 1.0 / vec2f(textureDimensions(face)); let kx = textureSampleLevel(face, lin, in.uv + vec2f(f.x, 0.0), 0.0).w - textureSampleLevel(face, lin, in.uv - vec2f(f.x, 0.0), 0.0).w; let ky = textureSampleLevel(face, lin, in.uv + vec2f(0.0, f.y), 0.0).w - textureSampleLevel(face, lin, in.uv - vec2f(0.0, f.y), 0.0).w;
  let slope = length(vec2f(kx, ky)) / (2.0 * f.x * W.size.x); let brink = clamp(0.55 * u + 0.5 - abs(k - 0.20) / max(slope, 1e-6), 0.0, 1.0) * smoothstep(0.0, 0.01, slope);
  o = mix(o, ink, max(rim * 0.6 * smoothstep(0.3, 1.0, k), brink) * (0.40 + 0.5 * t.a) * free);
  { // the Sun, a star with ruled rays; and, from afar, the Earth's path and the Earth as a mark on it
    let s = W.viewProj * vec4f(W.sun.xyz, 0.0); let cam = W.eye.xyz - W.here.xyz; let open_ = 1.0 - smoothstep(0.02, 0.2, k);
    if (s.w > 0.0 && open_ > 0.0) {
      let d = (in.uv - (s.xy / s.w * vec2f(0.5, -0.5) + 0.5)) * W.size.xy / u; let far = length(d); let R = 4.2; var ray = 0.0;
      for (var j = 0; j < 2; j++) { let n = select(36.0, 96.0, j == 1); let a = (atan2(d.y, d.x) / TAU + 0.5) * n; let h = hash(u32(a) % u32(n) + u32(j) * 991u + 7u); let start = R * (1.7 + 0.9 * h * f32(j)); let q2 = (far - start) / (R * select(3.0 + 9.0 * h * h, 1.5 + 3.0 * h, j == 1));
        if (q2 >= 0.0 && q2 < 1.0) { let half = (1.0 - q2) * select(0.75, 0.45, j == 1) * min(1.0, q2 * 12.0); ray = max(ray, clamp(half * u + 0.5 - abs(fract(a) - 0.5) / n * TAU * far * u, 0.0, 1.0) * min(half * u * 2.0, 1.0)); } }
      o += (vec3f(1.0, 0.55, 0.22) * 0.5 * exp(-far / (R * 3.0)) + vec3f(0.5, 0.18, 0.10) * 0.3 * exp(-far / (R * 11.0))) * open_; o = mix(o, vec3f(1.0, 0.95, 0.84), max(ray * 0.85, clamp((R - far) * u + 0.5, 0.0, 1.0)) * open_ * free);
    }
    if (W.far.w > 0.0) {
      let p = W.viewProj * vec4f(W.here.xyz, 1.0); let far = length((p.xy / p.w * vec2f(0.5, -0.5) + 0.5 - in.uv) * W.size.xy) / u; let b0 = beyond(in.uv); let foot = max(length(vec2f(beyond(in.uv + vec2f(W.size.z, 0.0)).x, beyond(in.uv + vec2f(0.0, W.size.w)).x) - b0.x), 1e-9);
      let path = clamp(0.45 * u + 0.5 - abs(b0.x) / foot, 0.0, 1.0) * step(0.0, b0.y) * smoothstep(7.0, 9.0, far); o = mix(o, LINE, max(path, max(clamp((2.2 - far) * u + 0.5, 0.0, 1.0), 0.5 * clamp(0.4 * u + 0.5 - abs(far - 7.0) * u, 0.0, 1.0))) * W.far.w * mix(0.3, 1.0, free));
    }
  }
  let dirt = (hash(u32(in.pos.x) + u32(in.pos.y) * 8192u) - 0.5) * 0.010; return vec4f(max(o + dirt, vec3f(0.0)), 1.0);
}
