// The light through the air of a globe. All places are in the globe's own space, where 1 is its radius. Light is told as
// everywhere: what comes back from white chalk in today's sunlight is 1.

/// How much of the sunlight reaches a point, 0 to 1 for each colour.
fn air_sun(p: vec3f, toward_sun: vec3f) -> vec3f {
  let r = length(p); return air_left(r * state.radius, dot(p, toward_sun) / r);
}

/// The light of the sky, and of the ground lit by it, that falls on a surface facing n.
fn air_sky(p: vec3f, n: vec3f, toward_sun: vec3f) -> vec3f {
  let r = length(p); let up = p / r; let mu = dot(up, toward_sun);
  let uv = vec2f(inset(sun_to(mu), 64.0), inset(sqrt(clamp((r - 1.0) * state.radius / state.high, 0.0, 1.0)), 16.0));
  let above = round_sky(uv, 0).rgb; let front = round_sky(uv, 1).rgb; let back = round_sky(uv, 2).rgb;
  let level = toward_sun - up * mu; let size = length(level); let side = select(vec3f(0.0), level / size, size > 1e-4);
  let u = dot(n, up); let s = dot(n, side); let rest = max(0.0, 1.0 - u * u - s * s);
  let below = state.ground * (above + max(mu, 0.0) * air_left(r * state.radius, mu));
  // a wall sees half sky and half ground
  let walls = select(back, front, s > 0.0) * s * s + 0.5 * (front + back) * rest + 0.5 * below * (1.0 - u * u);
  return walls + select(below, above, u > 0.0) * u * u;
}

/// What the air adds and takes between a point and `far`. An endless far gives the sky itself.
fn air_between(origin: vec3f, toward: vec3f, far: f32, toward_sun: vec3f) -> Glow {
  return air_look(origin, toward, far, toward_sun, 24, 0.5);
}

/// The same, with a say in how many steps it takes and where they start.
fn air_look(origin: vec3f, toward: vec3f, far: f32, toward_sun: vec3f, steps: i32, jitter: f32) -> Glow {
  let r = length(origin); let up = origin / r;
  let w = air_way(r * state.radius, dot(up, toward), dot(up, toward_sun), dot(toward, toward_sun), min(far, 1e6) * state.radius, steps, jitter);
  return Glow(w.light * PI_AIR, w.through, w.depth / state.radius);
}
