// Draws points of light, each as a dot of the pen. More light makes a larger dot, and never a paler one. A very bright
// one is a star: a white disc with rays round it, ruled as an engraver would.

const GAP = 2.2;

struct D {
  @builtin(position) screen: vec4f,
  @location(0) at: vec2f,
  @location(1) @interpolate(flat) radius: f32,
  @location(2) @interpolate(flat) colour: vec3f,
  /** How far its rays may reach, in times its own width. It is 0 when it has none. */
  @location(3) @interpolate(flat) reach: f32,
}

@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> D {
  begin();
  var o: D;
  o.screen = vec4f(2.0, 2.0, 2.0, 1.0);
  let s = spark(n);
  if (s.radius <= 0.0) { return o; }
  let p = on_screen(s.at);
  if (p.w <= 0.0) { return o; }
  // all the light that comes from it, against that of a pixel of white chalk in the Sun
  let wide = s.radius / pixel_at(s.at);
  let light = grey(s.light) * wide * wide * room.exposure * through_gas(s.at, p.xy / p.w);
  if (light < 1e-4) { return o; }
  let ink = inked(s.light / max(grey(s.light), 1e-9) * 0.4 / room.exposure);
  // a very bright one hardly grows, but it has longer rays. A thing that shows its true size is not smaller than that
  let much = 1.15 * pow(light, 0.30) / 6.0;
  let r = max(6.0 * select(1.0 + 0.15 * log(much), much, much < 1.0) * room.fine, wide * smoothstep(1.0, 2.0, much));
  o.reach = 1.6 * smoothstep(1.0, 2.0, much) * (1.0 + 0.5 * log(max(much, 1.0)));
  let c = vec2f(f32(i & 1u), f32(i >> 1u)) * 2.0 - 1.0;
  // a dot keeps the lines behind it a little way off, so that it stands out among them
  o.at = c * (r + max(1.0 + GAP * room.fine, o.reach * 12.0 * r));
  o.radius = r;
  o.colour = ink.rgb;
  o.screen = vec4f(p.xy + o.at / (room.size * 0.5) * p.w, p.zw);
  return o;
}

/** How much of the ink of its rays is here. */
fn rays(at: vec2f, R: f32, reach: f32) -> f32 {
  let far = length(at);
  var ink = 0.0;
  for (var j = 0; j < 2; j++) {
    let n = select(36.0, 96.0, j == 1);
    let a = (atan2(at.y, at.x) / (2.0 * PI) + 0.5) * n;
    let h = random_of(u32(a) % u32(n), u32(j)).x;
    let start = R * (1.7 + 0.9 * h * f32(j));
    let k = (far - start) / (R * reach * select(3.0 + 9.0 * h * h, 1.5 + 3.0 * h, j == 1));
    if (k < 0.0 || k >= 1.0) { continue; }
    let half = (1.0 - k) * select(0.75, 0.45, j == 1) * min(1.0, k * 12.0) * room.fine;
    let off = abs(fract(a) - 0.5) / n * (2.0 * PI) * far;
    ink = max(ink, clamp(half + 0.5 - off, 0.0, 1.0) * min(half * 2.0, 1.0));
  }
  return ink;
}

@fragment fn fs(v: D) -> @location(0) vec4f {
  let far = length(v.at);
  let a = clamp(v.radius + 0.5 - far, 0.0, 1.0) * min(v.radius * 2.0, 1.0);
  // the middle of a bright one is almost white
  let size = v.radius / room.fine;
  let c = mix(v.colour, vec3f(1.0, 0.97, 0.88), 0.7 * smoothstep(1.0, 0.3, far / max(v.radius, 0.01)) * smoothstep(2.0, 6.0, size));
  if (v.reach > 0.0) {
    let ink = max(a, 0.85 * rays(v.at, v.radius, v.reach));
    return vec4f(mix(vec3f(1.0, 0.95, 0.84), c, a) * ink, ink);
  }
  let clear = clamp(v.radius + GAP * room.fine + 0.5 - far, 0.0, 1.0) * smoothstep(0.8, 2.0, size) * smoothstep(6.0, 4.0, size);
  return vec4f(c * a, max(a, clear));
}
