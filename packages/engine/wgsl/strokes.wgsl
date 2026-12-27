// Draws the ways of bits that were kept, each as one stroke of the pen. A bit moves along its way, and the stroke shows where
// it was a little before and will be a little later.

// In front of this stands in how many PIECES each is cut.

struct V {
  @builtin(position) screen: vec4f,
  @location(0) @interpolate(linear) across: f32,
  @location(1) @interpolate(linear) half: f32,
  @location(2) @interpolate(linear) colour: vec3f,
}

fn own_number(n: u32) -> f32 {
  var v = n * 747796405u + 2891336453u;
  v = ((v >> ((v >> 28u) + 4u)) ^ v) * 277803737u;
  return f32(((v >> 22u) ^ v) >> 8u) / 16777216.0;
}

@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  begin();
  var o: V;
  o.screen = vec4f(2.0, 2.0, 2.0, 1.0);
  let bit = Bit(n, vec2f(0.0), 0u, vec3f(own_number(n), own_number(n + 1013u), own_number(n + 50021u)));
  let mid = path(bit, 0.0);
  let c = on_screen(mid.at);
  if (mid.here < 0.03) { return o; }

  let long = stay(bit);
  let k = f32(i >> 1u) / f32(PIECES);
  let e = select(-1.0, 1.0, (i & 1u) == 1u);
  let when = (k - 0.5) * long;
  // a stroke that comes back to where it began is a ring, and has no ends
  let ends = on_screen(path(bit, -0.5 * long).at);
  let ends2 = on_screen(path(bit, 0.5 * long).at);
  let ring = 1.0 - smoothstep(0.002, 0.06, distance(ends.xy / ends.w, ends2.xy / ends2.w));
  // one that is short and lies outside the screen is left out
  if (any(abs(c.xy) > vec2f(1.3 * c.w)) && distance(ends.xy / ends.w, c.xy / c.w) < 0.3) { return o; }
  let way = path(bit, when);
  let p = on_screen(way.at);
  let q = on_screen(path(bit, when + 0.5 * long / f32(PIECES)).at);
  if (p.w <= 0.0 || q.w <= 0.0) { return o; }
  let half = room.size * 0.5;
  let along = (q.xy / q.w - p.xy / p.w) * half;
  let far = length(along);
  let dir = along / max(far, 1e-5);

  let spot = c.xy / c.w;
  let ink = inked(light_of(mid, spot) * select(1.0, through_gas(mid.at, spot), grey(mid.light) > 0.0));
  let press = ink.w;
  // what hardly moves on the screen leaves no line
  let moving = smoothstep(0.32, 1.6, 2.0 * f32(PIECES) * far / room.fine);
  let wide = mix(0.45, 2.1, press * press) * room.fine * mix(pow(max(sin(PI * k), 0.0), 0.7), 1.0, ring)
    * 1.85 * way.here * moving * smoothstep(0.0, 0.011, press);
  let r = wide * 0.5 + 0.8;
  o.screen = vec4f(p.xy + vec2f(-dir.y, dir.x) * e * r / half * p.w, p.zw);
  o.across = e * r;
  o.half = wide * 0.5;
  o.colour = ink.rgb;
  return o;
}

@fragment fn fs(v: V) -> @location(0) vec4f {
  let a = clamp(v.half + 0.5 - abs(v.across), 0.0, 1.0) * min(v.half * 2.0, 1.0);
  return vec4f(v.colour * a, a);
}
