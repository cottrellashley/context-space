fn air_many(r: f32, mu_sun: f32) -> vec3f {
  return many(vec2f(inset(sun_to(mu_sun), 32.0), inset(sqrt(clamp((r - state.radius) / state.high, 0.0, 1.0)), 32.0))).rgb;
}

/// How gas scatters, by the cosine of the angle.
fn gas_way(c: f32) -> f32 { return 3.0 / (16.0 * PI_AIR) * (1.0 + c * c); }

/// How haze scatters: most of it forward, and a little back.
fn haze_way(c: f32) -> f32 {
  let g = state.haze_forward; let k = 3.0 / (8.0 * PI_AIR) * (1.0 - g * g) / (2.0 + g * g);
  return k * (1.0 + c * c) / pow(max(1.0 + g * g - 2.0 * g * c, 1e-4), 1.5);
}

struct Way { light: vec3f, through: vec3f, depth: f32 }

/// Along a ray, in kilometres. `r` and `mu` are where it starts, and it is told where the Sun is by its own height
/// (`mu_sun`) and by the cosine between ray and Sun. `far` can be endless.
fn air_way(r_in: f32, mu_in: f32, mu_sun_in: f32, c: f32, far_in: f32, steps: i32, jitter: f32) -> Way {
  var r = r_in; var mu = mu_in; var mu_sun = mu_sun_in; var start = 0.0;
  let top = air_top(); var out = Way(vec3f(0.0), vec3f(1.0), 0.0);
  let outside = r > top;
  if (outside) {
    let e = air_meet(r, mu, top);
    if (e.x < 0.0 || e.x > far_in) { return out; }
    start = e.x; let q = sqrt(max(r * r + start * start + 2.0 * r * mu * start, 1.0));
    mu_sun = (r * mu_sun + start * c) / q; mu = (r * mu + start) / q; r = top;
  }
  let ground = air_meet(r, mu, state.radius); let leave = air_meet(r, mu, top).y;
  let hits = ground.x > 0.0;
  let far = min(select(leave, ground.x, hits), far_in - start);
  if (far <= 0.0) { return out; }
  let gas = gas_way(c); let haze = haze_way(c);
  // the steps are short where the air is thick: near the eye when the eye is low, and near the ground when it is high
  let low = clamp((r - state.radius) / state.high, 0.0, 1.0);
  let bottom = clamp(-r * mu / far, 0.0, 1.0);                       // where along the way it is lowest
  let split = select(0.0, bottom, low > 0.02);
  var last = 0.0; var weight = 0.0; let h0 = r - state.radius;
  for (var i = 0; i < steps; i++) {
    let x = (f32(i) + 1.0) / f32(steps); let xm = (f32(i) + jitter) / f32(steps);
    let next = far * air_spread(x, split); let t = far * air_spread(xm, split); let dt = next - last; last = next;
    let rr = r * r + t * t + 2.0 * r * mu * t; let q = sqrt(rr);
    let height = (h0 * (2.0 * state.radius + h0) + t * t + 2.0 * r * mu * t) / (q + state.radius);
    let ms = (r * mu_sun + t * c) / q; let m = air_mix(height);
    let sun = air_left(q, ms);
    let source = sun * (m.gas * gas + m.haze * haze) + air_many(q, ms) * (m.gas + m.haze);
    let here = exp(-m.lost * dt); let got = out.through * source * (1.0 - here) / max(m.lost, vec3f(1e-9));
    out.light += got; let g = got.g; out.depth += g * (start + t); weight += g; out.through *= here;
  }
  out.depth = select(start, out.depth / weight, weight > 0.0);
  return out;
}

/// Steps that gather around `split`, from 0 to 1.
fn air_spread(x: f32, split: f32) -> f32 {
  let a = sqrt(split); let b = sqrt(1.0 - split); let u = x * (a + b) - a;
  return split + sign(u) * u * u;
}
