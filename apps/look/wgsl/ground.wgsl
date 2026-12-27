struct Through {
  @builtin(position) clip: vec4f,
  @location(0) p: vec3f,
  @location(1) q: vec2f,
  @location(2) now: vec3f,
  @location(3) before: vec3f,
}

@vertex fn ground_net(v: Net) -> Through {
  let c = corner(v, CELLS); var o: Through;
  var h = ground_height(c.xy, c.z);
  h = select(h, h - c.w * 2e-6, h < 0.0);
  let p = lay(c.xy, h); let e = p - F.eye;
  o.p = e; o.q = c.xy; o.clip = F.clip * vec4f(e, 1.0);
  o.now = (F.still * vec4f(e, 1.0)).xyw; o.before = (F.last * vec4f(p - F.eye_last, 1.0)).xyw;
  return o;
}

@vertex fn ground_shade(v: Net, @builtin(instance_index) i: u32) -> @builtin(position) vec4f {
  let c = corner(v, CELLS);
  return SHADE * vec4f(lay(c.xy, ground_height(c.xy, c.z)), 1.0);
}

struct Painted {
  @location(0) colour: vec4f,
  @location(1) normal: vec4f,
  @location(2) more: vec4f,
  @location(3) moved: vec2f,
}

fn paint(s: Surface, kind: f32, now: vec3f, before: vec3f) -> Painted {
  return Painted(vec4f(s.colour, s.open), vec4f(s.normal, s.rough), vec4f(s.through, kind), (now.xy / now.z - before.xy / before.z) * vec2f(0.5, -0.5));
}

@fragment fn ground_paint(v: Through) -> Painted {
  now.year = F.year; let p = v.p + F.eye; var at: Ground;
  let dx = dpdx(v.q); let dy = dpdy(v.q);
  at.up = normalize(vec3f(p.xy, p.z + F.globe)); at.metres = p; at.step = max(length(v.p) * F.pixel, 0.004);
  at.height = above_sea(p);
  return paint(ground(at, v.q, dx, dy), 0.0, v.now, v.before);
}
