// Draws the ways of bits that were kept, each as one stroke of the pen. A bit moves along its way, and the stroke shows where
// it was a little before and will be a little later.

const PIECES = 8u;

/// Brings any brightness into what a screen can show, and keeps the colours true. AgX by Troy Sobotka, with the curve
/// fitted by Benjamin Wrensch, and a little more contrast.
fn shown(c: vec3f) -> vec3f {
  let into_ = mat3x3f(0.842479062, 0.042328242, 0.042375655, 0.0784336, 0.878468636, 0.0784336, 0.079223745, 0.079166127, 0.879142974);
  let back = mat3x3f(1.196879005, -0.052896852, -0.052971636, -0.098020881, 1.15190313, -0.09804345, -0.099029744, -0.098961177, 1.151073673);
  let x = clamp((log2(max(into_ * c, vec3f(1e-10))) + 12.47393) / 16.5, vec3f(0.0), vec3f(1.0));
  let x2 = x * x;
  let x4 = x2 * x2;
  var v = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
  v = pow(max(v, vec3f(0.0)), vec3f(1.22));
  v = mix(vec3f(grey(v)), v, 1.18);
  return max(back * v, vec3f(0.0));
}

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
fn on_screen(p: vec3f) -> vec4f { return room.clip * vec4f(to_room(p), 1.0); }

@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  begin();
  var o: V;
  o.screen = vec4f(2.0, 2.0, 2.0, 1.0);
  let bit = Bit(n, vec2f(0.0), 0u, vec3f(own_number(n), own_number(n + 1013u), own_number(n + 50021u)));
  let mid = path(bit, 0.0);
  let c = on_screen(mid.at);
  if (mid.here < 0.03 || c.w <= 0.0 || any(abs(c.xy) > vec2f(1.3 * c.w))) { return o; }

  // while time runs so fast that a bit goes farther in one picture, the stroke is as long as that
  let long = max(stay(bit), now.shutter);
  let k = f32(i >> 1u) / f32(PIECES);
  let e = select(-1.0, 1.0, (i & 1u) == 1u);
  let when = (k - 0.5) * long;
  let way = path(bit, when);
  let p = on_screen(way.at);
  let q = on_screen(path(bit, when + long / 16.0).at);
  if (p.w <= 0.0 || q.w <= 0.0) { return o; }
  let half = room.size * 0.5;
  let along = (q.xy / q.w - p.xy / p.w) * half;
  let far = length(along);
  let dir = along / max(far, 1e-5);

  let light = mid.light * pow(max(grey(mid.light), 1e-12), -0.36) * room.exposure;
  let c3 = shown(light);
  let t = pow(clamp(grey(c3), 0.0, 1.0), 0.70);
  let press = smoothstep(0.03, 0.85, t);
  // what hardly moves on the screen leaves no line
  let moving = smoothstep(0.02, 0.10, far / room.fine);
  let wide = mix(0.45, 2.1, press * press) * room.fine * pow(max(sin(PI * k), 0.0), 0.7) * (0.55 + 1.3 * pow(bit.chance.x, 3.0))
    * mid.here * way.here * moving * smoothstep(0.02, 0.08, t);
  let r = wide * 0.5 + 0.8;
  let warm = smoothstep(0.44, 0.66, c3.r / max(c3.r + c3.b, 0.01));
  let hue = mix(vec3f(0.62, 0.86, 1.0), vec3f(1.0, 0.56, 0.22), warm);
  o.screen = vec4f(p.xy + vec2f(-dir.y, dir.x) * e * r / half * p.w, p.zw);
  o.across = e * r;
  o.half = wide * 0.5;
  o.colour = mix(hue, vec3f(1.0, 0.93, 0.78), 0.65 * pow(press, 4.0)) * (0.30 + 0.70 * press);
  return o;
}

@fragment fn fs(v: V) -> @location(0) vec4f {
  let a = clamp(v.half + 0.5 - abs(v.across), 0.0, 1.0) * min(v.half * 2.0, 1.0);
  return vec4f(v.colour * a, a);
}
