// The face of the young Earth. Its lines go round it, and the clouds bend them.

fn place(v: Vertex) -> vec3f { return v.at * vec3f(vec2f(1.0 + 0.5 * state.bulge), 1.0 - state.bulge); }

/// A place in the pattern of the clouds. What lies side by side on one round runs together while it turns too quickly.
fn carried(p: vec3f, wide: vec2f) -> vec3f {
  return vec3f(p.xy * wide.x * (1.0 - state.smear) + 5.0 * state.smear, p.z * wide.y);
}

/// How much cloud there is, about 0 to 1. Winds draw it out along the rounds, and it curls where two of them meet.
fn cloud(p: vec3f, pixel: f32) -> f32 {
  let bent = p + 0.10 * swirl(carried(p, vec2f(2.2, 3.0))) + 0.030 * swirl(carried(p, vec2f(6.0, 8.0)) + 9.0);
  return 0.5 + 0.72 * fbm(carried(bent, vec2f(2.4, 5.0)) + 3.0, pixel * 5.0) + 0.07 * sin(p.z * 15.0 + 3.0 * noise(carried(p, vec2f(1.5, 2.0))));
}

fn surface(at: Point) -> Surface {
  let p = normalize(at.at);
  let pixel = pixel_at(at.at);
  let c = cloud(p, pixel);
  let rim = 0.30 + 0.70 * clamp(dot(at.normal, at.toward), 0.0, 1.0);

  // below the clouds: molten rock with a thin crust that breaks up, or a sea with a little land
  let bent = p + 0.05 * noise(p * 9.0);
  let plates = cells(bent * 5.0);
  let crack = eased(0.16, 0.02, plates.next - plates.near) * (1.0 - state.smear);
  let ember = mix(blackbody(1150.0) * 0.4, blackbody(1650.0), crack + 0.22 * state.smear) * state.molten;
  let high = fbm(p * 2.6 + 40.0, pixel * 2.6);
  let shore = eased(0.0, 0.03, high - mix(0.62, 0.0, sqrt(state.land))) * (1.0 - state.smear) * (1.0 - state.molten);
  let ground = mix(mix(vec3f(0.030, 0.052, 0.066), vec3f(0.13, 0.115, 0.095), shore), vec3f(0.045), state.molten);

  // steam hides most of it at first, and draws back as the sea cools
  let open = mix(0.46, mix(0.56, 0.30, state.hot), 1.0 - state.molten);
  let soft = 1.0 + 2.0 * state.smear;
  let hides = eased(open - 0.10 * soft, open + 0.14 * soft, c) * (1.0 - state.vapour);
  let white = vec3f(0.62, 0.60, 0.56) * (0.62 + 0.5 * eased(open, 1.0, c));
  var s = plain(mix(ground, white, hides), at.normal);
  s.rough = 1.0;
  s.glow = ember * (1.0 - hides) * rim * (1.0 - state.vapour);
  // at first it is wrapped in rock vapour, as hot as the filament of a lamp
  s.glow += blackbody(2120.0 + 900.0 * (c - 0.5)) * rim * state.vapour;
  s.rule = vec2f((asin(clamp(p.z, -1.0, 1.0)) + 0.055 * (c - 0.5)) * eye.unit, 1e30);
  return s;
}
