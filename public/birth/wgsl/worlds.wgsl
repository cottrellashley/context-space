// Small worlds on their way round the Sun: a line along the way each has come, and the world at its head. While the ages run past,
// a world is drawn as several of its ellipses at once, turned evenly round, since its orbit sways far faster than the eye could follow.
struct World { a: f32, e: f32, inc: f32, node: f32, peri: f32, head: f32, tail: f32, wide: f32, col: vec3f, ink: f32, dot: f32, flash: f32, spare: vec2f };
@group(1) @binding(0) var<storage, read> worlds: array<World>;
const PIECES = 160u;
fn place(w: World, E: f32) -> vec3f {
  let b = w.a * sqrt(max(1.0 - w.e * w.e, 0.0)); let p = vec2f(w.a * (cos(E) - w.e), b * sin(E)); let c = cos(w.peri); let s = sin(w.peri); let q = vec2f(c * p.x - s * p.y, s * p.x + c * p.y); let ci = cos(w.inc); let cn = cos(w.node); let sn = sin(w.node);
  return vec3f(cn * q.x - sn * ci * q.y, sn * q.x + cn * ci * q.y, sin(w.inc) * q.y);
}
struct L { @builtin(position) pos: vec4f, @location(0) @interpolate(linear) across: f32, @location(1) @interpolate(linear) half: f32, @location(2) @interpolate(linear) col: vec4f };
@vertex fn line(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> L {
  let w = worlds[n]; let k = f32(i >> 1u) / f32(PIECES); let e = select(-1.0, 1.0, (i & 1u) == 1u); let E = w.head - k * w.tail * TAU; let none = L(vec4f(2.0, 2.0, 2.0, 1.0), 0.0, 0.0, vec4f(0.0));
  let p = S.viewProj * vec4f(place(w, E), 1.0); let q = S.viewProj * vec4f(place(w, E + 0.01), 1.0); if (w.ink <= 0.0 || p.w <= 1e-5 || q.w <= 1e-5) { return none; }
  let half = S.size.xy * 0.5; let a = p.xy / p.w; let way = (q.xy / q.w - a) * half; let dir = way / max(length(way), 1e-6); let whole = step(0.999, w.tail); let free = room(a * vec2f(0.5, -0.5) + 0.5);
  let wide = w.wide * S.size.y / 900.0 * select(pow(max(1.0 - k, 1e-4), 0.8), 1.0, whole > 0.5); let r = wide * 0.5 + 0.8;
  return L(vec4f(a + vec2f(-dir.y, dir.x) * e * r / half, 0.0, 1.0), e * r, wide * 0.5, vec4f(w.col, w.ink * mix(1.0 - 0.75 * k, 1.0, whole) * mix(0.25, 1.0, free)));
}
@fragment fn pen(v: L) -> @location(0) vec4f { let a = clamp(v.half + 0.5 - abs(v.across), 0.0, 1.0) * min(v.half * 2.0, 1.0) * v.col.a; return vec4f(v.col.rgb * a, a); }

struct D { @builtin(position) pos: vec4f, @location(0) at: vec2f, @location(1) @interpolate(flat) n: u32 };
@vertex fn dot_(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> D {
  let w = worlds[n]; let c = vec2f(f32(i & 1u), f32(i >> 1u)) * 2.0 - 1.0; let p = S.viewProj * vec4f(place(w, w.head), 1.0); if (p.w <= 1e-5 || (w.dot <= 0.0 && w.flash <= 0.0)) { return D(vec4f(2.0, 2.0, 2.0, 1.0), vec2f(0.0), n); }
  let r = max(w.dot * 2.0 + 2.0, select(0.0, 46.0, w.flash > 0.0)); return D(vec4f(p.xy / p.w + c * r * S.size.y / 900.0 / (S.size.xy * 0.5), 0.0, 1.0), c * r, n);
}
@fragment fn mark(v: D) -> @location(0) vec4f {
  let w = worlds[v.n]; let u = S.size.y / 900.0; let far = length(v.at); var a = clamp((w.dot - far) * u + 0.5, 0.0, 1.0) * step(0.001, w.dot); var col = mix(w.col, vec3f(1.0, 0.97, 0.90), 0.6);
  if (w.flash > 0.0) {      // two worlds have just met: a star of short ruled rays that opens and fades. flash goes from 1 to 0
    let open_ = 1.0 - w.flash; let R = 3.0 + 26.0 * sqrt(open_) * w.wide; let m = 30.0; let t = (atan2(v.at.y, v.at.x) / TAU + 0.5) * m; let h = fract(sin(floor(t) * 12.9898 + f32(v.n) * 4.1) * 43758.5453); let k = (far - R * (0.25 + 0.5 * open_)) / (R * (0.35 + 0.8 * h));
    if (k > 0.0 && k < 1.0) { let half = (1.0 - k) * 0.9 * min(1.0, k * 8.0); a = max(a, clamp(half * u + 0.5 - abs(fract(t) - 0.5) / m * TAU * far * u, 0.0, 1.0) * min(half * u * 2.0, 1.0) * smoothstep(0.0, 0.35, w.flash)); }
    a = max(a, clamp((3.2 * w.flash * w.wide - far) * u + 0.5, 0.0, 1.0)); col = mix(vec3f(1.0, 0.70, 0.38), vec3f(1.0, 0.96, 0.86), w.flash);
  }
  a *= w.ink; return vec4f(col * a, a);
}
