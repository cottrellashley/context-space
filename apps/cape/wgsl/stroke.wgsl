// Strokes of wind, laid on the page after everything else. Each stands in its own square of the page. As the view grows,
// larger ones take the place of the small ones.

const ACROSS = 9u; const UP = 7u;
const APART = 58.0;                        // metres, for the smallest
const PARTS = 64u;

struct Blown { @builtin(position) clip: vec4f, @location(0) across: f32, @location(1) @interpolate(linear) much: f32, @location(2) wide: f32 }

@vertex fn wind(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> Blown {
  let larger = n >= ACROSS * UP; let which = n % (ACROSS * UP); let size_ = select(V.wind.x, V.wind.y, larger); let seen = select(V.wind.z, V.wind.w, larger);
  let here = floor(V.middle / (APART * size_)) + vec2f(f32(which % ACROSS) - f32(ACROSS / 2u), f32(which / ACROSS) - f32(UP / 2u)); let key = u32(i32(here.x) * 7919 + i32(here.y) * 104729 + 50000000) + select(0u, 977u, larger);
  let r = random_of(key, 21u); let r2 = random_of(key, 22u); let start = (here + r2.zx) * APART * size_; let u = f32(i >> 1u) / f32(PARTS - 1u);
  let a = breath(u, r, r2, V.beat); let b = breath(min(u + 0.004, 1.004), r, r2, V.beat); let to = 2.0 / (V.step * V.size);
  let p = (start + size_ * vec2f(a.at.x, a.at.y * SLANT + a.at.z * RISE) - V.middle) / V.step; let p2 = (start + size_ * vec2f(b.at.x, b.at.y * SLANT + b.at.z * RISE) - V.middle) / V.step;
  let d = p2 - p; let side = vec2f(-d.y, d.x) / max(length(d), 1e-4); var o: Blown; o.much = a.much * seen; o.wide = mix(0.6, 1.4, a.much) * V.k; let half = o.wide + 1.0; o.across = (f32(i & 1u) * 2.0 - 1.0) * half;
  o.clip = vec4f((p + side * o.across) * 2.0 / V.size, 0.0, 1.0); return o;
}
@fragment fn wind_paint(v: Blown) -> @location(0) vec4f {
  let night_ = eased(0.02, -0.12, V.sun.z); let ink = mix(vec3f(1.0, 0.985, 0.95), vec3f(0.50, 0.58, 0.72), night_);
  return vec4f(ink, 1.0) * (clamp(v.wide - abs(v.across) + 0.5, 0.0, 1.0) * v.much * mix(0.80, 0.45, night_));
}
