// What the air is made of, and how light goes through it. Everything here is in kilometres.
//
// Three things are in it. Gas scatters blue light more than red. Haze, which is dust, salt and droplets, scatters all
// colours forward. Ozone takes some green and red away high up, which is why the sky after sunset is blue and not green.
// The model is Sébastien Hillaire's, "A Scalable and Production Ready Sky and Atmosphere Rendering Technique", 2020.

const PI_AIR = 3.14159265359;

/// How high the air reaches above the ground.
fn air_top() -> f32 { return state.radius + state.high; }

struct Mix {
  gas: vec3f,
  haze: vec3f,
  /// All that a ray loses here.
  lost: vec3f,
}

/// What is in the air at a height.
fn air_mix(height: f32) -> Mix {
  let h = max(height, 0.0);
  let gas = state.gas * exp(-h / state.gas_high);
  let haze = state.haze * exp(-h / state.haze_high);
  let ozone = state.ozone * max(0.0, 1.0 - abs(h - 25.0) / 15.0);
  return Mix(gas, haze * state.haze_white, gas + haze + ozone);
}

/// Where a ray that starts at r from the middle, with cosine mu to straight up, meets a ball. Less than 0 for never.
fn air_meet(r: f32, mu: f32, ball: f32) -> vec2f {
  let d = r * r * (mu * mu - 1.0) + ball * ball;
  if (d < 0.0) { return vec2f(-1.0); }
  let s = sqrt(d);
  return vec2f(-r * mu - s, -r * mu + s);
}

/// The place in the table `thin` for a height and a direction. It has more room near the horizon, where it changes fast.
fn thin_uv(r_in: f32, mu: f32) -> vec2f {
  let bottom = state.radius; let top = air_top();
  let r = clamp(r_in, bottom, top);
  let edge = sqrt(top * top - bottom * bottom);
  let rho = sqrt(max(0.0, r * r - bottom * bottom));
  let d = max(0.0, -r * mu + sqrt(max(0.0, r * r * (mu * mu - 1.0) + top * top)));
  let least = top - r; let most = rho + edge;
  return vec2f((d - least) / max(most - least, 1e-4), rho / edge);
}

fn thin_from(uv: vec2f) -> vec2f {
  let bottom = state.radius; let top = air_top();
  let edge = sqrt(top * top - bottom * bottom);
  let rho = edge * uv.y; let r = sqrt(rho * rho + bottom * bottom);
  let least = top - r; let most = rho + edge; let d = least + uv.x * (most - least);
  let mu = select(clamp((edge * edge - rho * rho - d * d) / (2.0 * r * d), -1.0, 1.0), 1.0, d < 1e-4);
  return vec2f(r, mu);
}

/// A table is read from the middle of its first point to the middle of its last.
fn inset(x: f32, n: f32) -> f32 { return (clamp(x, 0.0, 1.0) * (n - 1.0) + 0.5) / n; }
fn outset(i: u32, n: f32) -> f32 { return f32(i) / (n - 1.0); }

/// The height of the Sun in the tables. It has more room where the Sun is low.
fn sun_to(mu: f32) -> f32 { return 0.5 + 0.5 * sign(mu) * sqrt(abs(mu)); }
fn sun_from(x: f32) -> f32 { let y = x * 2.0 - 1.0; return sign(y) * y * y; }
