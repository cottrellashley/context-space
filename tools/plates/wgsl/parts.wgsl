// Things made of parts, such as the temple.
@group(1) @binding(0) var<storage, read> stones: array<Stone>;
struct Stand { at: vec3f, turn: f32 }
@group(1) @binding(1) var<uniform> stand: Stand;

struct Hewn { @location(0) at: vec3f, @location(1) normal: vec3f, @location(2) own: vec2f }
struct Shown {
  @invariant @builtin(position) clip: vec4f, @location(0) p: vec3f, @location(1) normal: vec3f, @location(2) local: vec3f,
  @location(3) @interpolate(flat) own: vec4f, @location(4) @interpolate(flat) look: vec2f, @location(5) @interpolate(flat) life: vec2f,
}
fn to_world(p: vec3f) -> vec3f { let c = cos(stand.turn); let s = sin(stand.turn); return vec3f(p.x * c - p.y * s, p.x * s + p.y * c, p.z); }
fn from_world(p: vec3f) -> vec3f { let c = cos(stand.turn); let s = sin(stand.turn); return vec3f(p.x * c + p.y * s, p.y * c - p.x * s, p.z); }

@vertex fn part_net(v: Hewn) -> Shown {
  let s = stones[u32(v.own.y)]; let k = stone_place(s, v.at, v.normal, B.year, true); var o: Shown; if (!k.here) { o.clip = vec4f(2.0, 2.0, 2.0, 1.0); return o; }
  let p = to_world(k.at) + stand.at; o.clip = to_picture(p); o.p = p; o.normal = to_world(k.normal); o.local = v.at; o.own = vec4f(s.seed, v.own.x, B.year - s.set_, 0.0); o.look = vec2f(s.colour, s.made_of);
  let again = B.year >= s.back - DRAWING; let lying = !again && B.year >= s.gone;
  o.life = select(select(vec2f(s.set_ - DRAWING, s.gone), vec2f(s.gone, s.until), lying), vec2f(s.back - DRAWING, 1e9), again); return o;
}
@fragment fn part_paint(v: Shown) -> Laid {
  let n = from_world(normalize(v.normal)); let step_ = max(B.dot * 1.5, 0.0008); var s: Surface;
  if (v.look.x >= 0.0) { s = built_surface(v.look.x, v.look.y, v.local, v.own.x, n, v.own.z, step_); } else { s = stone_surface(v.local, v.own.x, v.own.y, n, v.own.z, vec3f(0.0, 0.0, 1.0), step_, 0.0); }
  s.normal = to_world(s.normal); return lay_down(s, v.p, IS_STONE, v.life.x, v.life.y);
}
