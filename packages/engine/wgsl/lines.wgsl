// Draws fine lines that keep their width on the screen. The form says where each one is, and how wide.

// In front of this stands in how many PIECES each is cut.

struct V {
  @builtin(position) screen: vec4f,
  @location(0) @interpolate(linear) across: f32,
  @location(1) @interpolate(linear) half: f32,
  @location(2) @interpolate(linear) colour: vec3f,
}

@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  begin();
  var o: V;
  o.screen = vec4f(2.0, 2.0, 2.0, 1.0);
  let k = f32(i >> 1u) / f32(PIECES);
  let t = line(n, k);
  if (t.at.x > 1e29) { return o; }
  // the way it goes, from a spot a little farther on, or a little back at its end
  let on = select(1.0, -1.0, 2u * (i >> 1u) >= PIECES);
  let p = on_screen(t.at);
  let q = on_screen(line(n, k + on * 0.5 / f32(PIECES)).at);
  if (p.w <= 0.0 || q.w <= 0.0) { return o; }
  let half = room.size * 0.5;
  let way = (q.xy / q.w - p.xy / p.w) * half * on;
  let dir = way / max(length(way), 1e-5);
  let ink = inked(t.colour * through_gas(t.at, p.xy / p.w));
  let wide = t.wide * room.fine * t.cover;
  let r = wide * 0.5 + 0.8;
  let e = select(-1.0, 1.0, (i & 1u) == 1u);
  o.screen = vec4f(p.xy + vec2f(-dir.y, dir.x) * e * r / half * p.w, p.zw);
  o.across = e * r;
  o.half = wide * 0.5;
  o.colour = ink.rgb;
  return o;
}

@fragment fn fs(v: V) -> @location(0) vec4f {
  let a = clamp(v.half + 0.5 - abs(v.across), 0.0, 1.0) * clamp(v.half * 2.0, 0.0, 1.0);
  return vec4f(v.colour * a, a);
}
