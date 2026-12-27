@group(1) @binding(0) var<storage, read> stones: array<Stone>;

const FRONT = vec2f(0.96726, -0.25376);       // the way that the temple looks
const FLOOR_HIGH = 71.28;

struct Hewn { @location(0) at: vec3f, @location(1) normal: vec3f, @location(2) own: vec2f }
struct Shown {
  @builtin(position) clip: vec4f, @location(0) p: vec3f, @location(1) normal: vec3f, @location(2) local: vec3f,
  @location(3) @interpolate(flat) own: vec4f, @location(4) now: vec3f, @location(5) before: vec3f, @location(6) @interpolate(flat) made: f32, @location(7) @interpolate(flat) look: vec2f,
}

fn to_world(p: vec3f) -> vec3f { return vec3f(FRONT * p.x + vec2f(-FRONT.y, FRONT.x) * p.y, p.z); }
fn from_world(p: vec3f) -> vec3f { return vec3f(dot(p.xy, FRONT), dot(p.xy, vec2f(-FRONT.y, FRONT.x)), p.z); }

@vertex fn stone_net(v: Hewn) -> Shown {
  let s = stones[u32(v.own.y)]; let k = stone_place(s, v.at, v.normal, F.year, F.look > 0.5); var o: Shown; if (!k.here) { o.clip = vec4f(2.0, 2.0, 2.0, 1.0); return o; }
  let p = to_world(k.at) + vec3f(0.0, 0.0, FLOOR_HIGH); let e = p - F.eye; o.p = e; o.clip = F.clip * vec4f(e, 1.0); o.normal = to_world(k.normal); o.local = v.at; o.own = vec4f(s.seed, v.own.x, F.year - s.set_, k.down);
  o.made = k.made; o.look = vec2f(s.colour, s.made_of); o.now = (F.still * vec4f(e, 1.0)).xyw; o.before = (F.last * vec4f(p - F.eye_last, 1.0)).xyw; return o;
}
@vertex fn stone_shade(v: Hewn) -> @builtin(position) vec4f {
  let s = stones[u32(v.own.y)]; let k = stone_place(s, v.at, v.normal, F.year, F.look > 0.5); if (!k.here || k.made < 0.55) { return vec4f(2.0, 2.0, 2.0, 1.0); }
  return SHADE * vec4f(to_world(k.at) + vec3f(0.0, 0.0, FLOOR_HIGH), 1.0);
}
@fragment fn stone_paint(v: Shown) -> Painted {
  let n = from_world(normalize(v.normal)); let step_ = max(length(v.p) * F.pixel * select(1.0, 3.0, F.look > 0.5), 0.0008); var s: Surface;
  if (v.look.x >= 0.0) { s = built_surface(v.look.x, v.look.y, v.local, v.own.x, n, v.own.z, step_); } else { s = stone_surface(v.local, v.own.x, v.own.y, n, v.own.z, vec3f(0.0, 0.0, 1.0), step_, 0.0); }
  s.normal = to_world(s.normal); return paint(s, 0.55 + 0.45 * v.made, v.now, v.before);
}
