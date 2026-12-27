// What a blow throws out, as strokes of the pen. Where each piece is follows straight from the time, so it runs backwards as well as forwards:
// a piece starts when the hole has opened as far as where it lay, the sooner the faster, and then only the Moon's pull acts on it.
struct V { @builtin(position) pos: vec4f, @location(0) @interpolate(linear) across: f32, @location(1) @interpolate(linear) half: f32, @location(2) @interpolate(linear) col: vec4f };
const PULL = 0.00162; const PARTS = 8u; const VAPOUR = 34000u; const STONE = 37000u;      // kilometres a second, each second
fn h2(n: u32, k: u32) -> f32 { return hash1(n * 7u + k * 1000003u); }
fn over(at: vec2f, z: f32) -> vec3f { let l = max(length(at), 1e-6); let a = l / MOON; return (W.spot.xyz * cos(a) + (W.across.xyz * at.x + cross(W.spot.xyz, W.across.xyz) * at.y) / l * sin(a)) * (1.0 + z / MOON); }
struct Path { a: f32, x: f32, out_: f32, up: f32, start: f32, land: f32 };
fn path(n: u32) -> Path {
  let R = W.spot.w * 0.5; let T = W.many.y; var a = h2(n, 1u) * TAU; if (h2(n, 2u) < 0.72) { let ray = floor(h2(n, 3u) * 130.0); a = (ray + hash1(u32(ray) + 77u) * 0.8) / 130.0 * TAU + (h2(n, 1u) + h2(n, 4u) + h2(n, 5u) - 1.5) * 0.030; }
  let x = pow(mix(pow(0.20, 1.6), pow(0.97, 1.6), h2(n, 6u)), 1.0 / 1.6); let lean = 1.0 + 0.16 * cos(a - W.many.z);      // farther and lower on the side the stone was heading for
  let v = 0.65 * sqrt(PULL * R) * pow(x, -1.0 / 0.41) * pow(1.0 - x / 1.3, 0.3) * (0.94 + 0.12 * h2(n, 7u)); let steep = 0.80 - 0.10 * cos(a - W.many.z); let up = v * sin(steep);
  return Path(a, x * R, v * cos(steep) * lean, up, T / 1.5707963 * asin(pow(x, 1.0 / 0.36)), 2.0 * up / PULL);
}
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  let none = V(vec4f(2.0, 2.0, 2.0, 1.0), 0.0, 0.0, vec4f(0.0)); let now = W.dug.w; let k = f32(i >> 1u) / f32(PARTS); let e = select(-1.0, 1.0, (i & 1u) == 1u); let more = 0.02; var A = vec3f(0.0); var B = vec3f(0.0); var w = 0.0; var col = vec4f(0.0);
  if (n < VAPOUR) {
    let p = path(n); let gone = now - p.start; if (gone <= 0.0) { return none; } let trail = 0.35 + min(gone * 0.10, 2.2) * (0.6 + 0.8 * h2(n, 8u)); let from_ = max(gone - trail, 0.0); let to = min(gone, p.land); if (from_ >= to) { return none; }
    let t = mix(from_, to, k); let t2 = t + (to - from_) * more; let way = vec2f(cos(p.a), sin(p.a)); A = over(way * (p.x + p.out_ * t), p.up * t - 0.5 * PULL * t * t); B = over(way * (p.x + p.out_ * t2), p.up * t2 - 0.5 * PULL * t2 * t2);
    let hot = exp(-gone / 7.0) * smoothstep(3.6, 0.8, p.x); let sunlit = 0.55 + 0.45 * clamp(dot(way, vec2f(dot(W.sun.xyz, W.across.xyz), dot(W.sun.xyz, cross(W.spot.xyz, W.across.xyz)))) * -1.0 + 0.4, 0.0, 1.0);
    w = (0.35 + 1.1 * pow(h2(n, 9u), 3.0)) * sin(3.14159 * min(k * 0.55 + 0.06, 1.0)) * (1.0 + 0.8 * hot); col = vec4f(mix(LINE, vec3f(1.0, 0.62, 0.26), hot), mix(0.62 * sunlit, 0.95, hot) * (0.35 + 0.65 * k));
  } else if (n < STONE) {      // rock turned to vapour, gone in a few seconds
    let up = 0.12 + 0.86 * h2(n, 1u); let a = h2(n, 2u) * TAU; let v = 1.6 + 5.0 * pow(h2(n, 3u), 2.0); let life = 1.2 + 2.6 * h2(n, 4u); if (now <= 0.0 || now > life) { return none; }
    let t = mix(max(now - 0.45, 0.0), now, k); let t2 = t + 0.01; let way = vec2f(cos(a), sin(a)) * sqrt(1.0 - up * up); A = over(way * v * t, up * v * t); B = over(way * v * t2, up * v * t2); let left = 1.0 - now / life; w = (0.5 + 0.9 * h2(n, 5u)) * k; col = vec4f(mix(vec3f(1.0, 0.55, 0.22), vec3f(1.0, 0.94, 0.82), left), left * left * 0.8);
  } else {      // the stone itself, still falling
    if (now >= 0.0) { return none; } let way = -vec2f(cos(W.many.z), sin(W.many.z)) * 0.7071; let t = now - 0.40 * (1.0 - k); let t2 = t + 0.01; A = over(way * -t * 17.0, 0.7071 * -t * 17.0); B = over(way * -t2 * 17.0, 0.7071 * -t2 * 17.0); col = vec4f(LINE, 0.9 * k); w = 1.06 / MOON / (W.up.w * max((W.viewProj * vec4f(A, 1.0)).w, 1e-6)) * 450.0 * k;
  }
  let p = W.viewProj * vec4f(A, 1.0); let q = W.viewProj * vec4f(B, 1.0); if (p.w <= 1e-5 || q.w <= 1e-5) { return none; }
  let half = W.size.xy * 0.5; let at = p.xy / p.w; let way = (q.xy / q.w - at) * half; let dir = way / max(length(way), 1e-6); let wide = w * unit(); let g = wide * 0.5 + 0.8;
  return V(vec4f((at + vec2f(-dir.y, dir.x) * e * g / half) * p.w, 1e-5, p.w), e * g, wide * 0.5, vec4f(col.rgb, col.a * W.many.w * mix(0.3, 1.0, room(at * vec2f(0.5, -0.5) + 0.5))));
}
@fragment fn fs(v: V) -> @location(0) vec4f { let a = clamp(v.half + 0.5 - abs(v.across), 0.0, 1.0) * min(v.half * 2.0, 1.0) * v.col.a; return vec4f(v.col.rgb * a, a); }
