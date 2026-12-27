// Draws points of light, each as a dot of the pen. More light makes a larger dot, and never a paler one.

const GAP = 2.2;

struct D {
  @builtin(position) screen: vec4f,
  @location(0) at: vec2f,
  @location(1) @interpolate(flat) radius: f32,
  @location(2) @interpolate(flat) colour: vec3f,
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
  let light = grey(s.light) * wide * wide * room.exposure;
  if (light < 1e-4) { return o; }
  let ink = inked(s.light / max(grey(s.light), 1e-9) * 0.4 / room.exposure);
  // a very bright one grows only a little more
  let much = 1.15 * pow(light, 0.30) / 10.0;
  let r = 10.0 * select(1.0 + 0.6 * log(much), much, much < 1.0) * room.fine;
  let c = vec2f(f32(i & 1u), f32(i >> 1u)) * 2.0 - 1.0;
  // a dot keeps the lines behind it a little way off, so that it stands out among them
  o.at = c * (r + 1.0 + GAP * room.fine);
  o.radius = r;
  o.colour = ink.rgb;
  o.screen = vec4f(p.xy + o.at / (room.size * 0.5) * p.w, p.zw);
  return o;
}

@fragment fn fs(v: D) -> @location(0) vec4f {
  let a = clamp(v.radius + 0.5 - length(v.at), 0.0, 1.0) * min(v.radius * 2.0, 1.0);
  // the middle of a bright one is almost white
  let c = mix(v.colour, vec3f(1.0, 0.97, 0.88), 0.7 * smoothstep(1.0, 0.3, length(v.at) / max(v.radius, 0.01)) * smoothstep(2.0, 6.0, v.radius));
  let clear = clamp(v.radius + GAP * room.fine + 0.5 - length(v.at), 0.0, 1.0) * smoothstep(0.8, 2.0, v.radius / room.fine);
  return vec4f(c * a, max(a, clear));
}
