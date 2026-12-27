// Draws the strokes that were chosen. The light where a stroke runs decides how hard the pen is pressed.
@group(3) @binding(2) var<storage, read> strokes: array<Stroke>;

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
  let s = strokes[n];
  let k = f32(i >> 1u) / 14.0;
  let e = select(-1.0, 1.0, (i & 1u) == 1u);
  let bit = Bit(s.index, s.at, s.level, s.chance);
  let when = s.after + (k - 0.5) * s.long;
  let way = path(bit, when);
  let p = on_screen(way.at);
  let q = on_screen(path(bit, when + s.long / 28.0).at);
  if (p.w <= 0.0 || q.w <= 0.0) { return o; }
  let half = room.size * 0.5;
  let a = p.xy / p.w;
  let along = (q.xy / q.w - a) * half;
  let dir = along / max(length(along), 1e-6);
  let c = drawn_together(light_of(way, a));
  let t = lifted(grey(c));
  let press = smoothstep(0.03, 0.85, t);
  let wide = mix(0.5, 3.6, pow(press, 1.15)) * room.fine * pow(max(sin(PI * k), 0.0), 0.6) * s.much
    * (0.7 + 0.6 * s.chance.y) * smoothstep(0.015, 0.06, t);
  let r = wide * 0.5 + 0.8;
  o.screen = vec4f((a + vec2f(-dir.y, dir.x) * e * r / half) * p.w, p.zw);
  o.across = e * r;
  o.half = wide * 0.5;
  let hue = mix(vec3f(0.62, 0.86, 1.0), vec3f(1.0, 0.66, 0.34), warm_of(c));
  o.colour = mix(hue, vec3f(1.0, 0.97, 0.90), 0.10 + 0.65 * press) * (0.50 + 0.52 * press);
  return o;
}
@fragment fn fs(v: V) -> @location(0) vec4f {
  let a = clamp(v.half + 0.5 - abs(v.across), 0.0, 1.0) * min(v.half * 2.0, 1.0);
  return vec4f(v.colour * a, a);
}
