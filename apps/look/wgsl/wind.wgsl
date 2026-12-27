// Strokes of wind, laid on the page after everything else. Each stands in its own square of land, so none follows the eye.

@group(1) @binding(0) var g_depth: texture_depth_2d;

const MANY = 7;           // squares to a side
const APART = 58.0;       // metres
const PARTS = 64u;

struct Blown { @builtin(position) clip: vec4f, @location(0) across: f32, @location(1) @interpolate(linear) much: f32, @location(2) wide: f32 }

@vertex fn wind(@builtin(vertex_index) i: u32, @builtin(instance_index) which: u32) -> Blown {
  var o: Blown; let here = floor(F.eye.xy / APART) + vec2f(f32(which % u32(MANY)), f32(which / u32(MANY))) - f32(MANY / 2); let key = u32(i32(here.x) * 7919 + i32(here.y) * 104729 + 50000000);
  let r = random_of(key, 21u); let r2 = random_of(key, 22u); let q = (here + r2.zx) * APART; let low = max(ground_height(q, 4.0), 0.0);
  let start = lay(q, low + mix(2.5, 24.0, r.y * r.y)); let u = f32(i >> 1u) / f32(PARTS - 1u);
  let a = breath(u, r, r2, F.beat); let b = breath(min(u + 0.004, 1.004), r, r2, F.beat); let e = start + a.at - F.eye; let e2 = start + b.at - F.eye;
  let c = F.still * vec4f(e, 1.0); let c2 = F.still * vec4f(e2, 1.0); if (min(c.w, c2.w) < 1.0) { o.clip = vec4f(2.0, 2.0, 2.0, 1.0); return o; }
  let d = (c2.xy / c2.w - c.xy / c.w) * F.size; let side = vec2f(-d.y, d.x) / max(length(d), 1e-4); let far = length(e); let k = max(F.size.y / 900.0, 1.0);
  o.much = a.much * eased(6.0, 16.0, far) * eased(240.0, 130.0, far); o.wide = mix(0.7, 1.7, o.much) * k * mix(1.0, 0.65, eased(30.0, 160.0, far)); let half = o.wide + 1.0; o.across = (f32(i & 1u) * 2.0 - 1.0) * half;
  o.clip = vec4f(c.xy / c.w + side * o.across * 2.0 / F.size, c.z / c.w, 1.0); return o;
}
@fragment fn wind_paint(v: Blown) -> @location(0) vec4f {
  let px = vec2i(v.clip.xy); if (textureLoad(g_depth, px, 0) > v.clip.z) { discard; }
  let night_ = eased(0.02, -0.12, F.sun.z); let ink = mix(vec3f(1.0, 0.985, 0.95), vec3f(0.50, 0.58, 0.72), night_);
  return vec4f(pow(ink, vec3f(2.2)), 1.0) * (clamp(v.wide - abs(v.across) + 0.5, 0.0, 1.0) * v.much * mix(0.85, 0.5, night_));
}
