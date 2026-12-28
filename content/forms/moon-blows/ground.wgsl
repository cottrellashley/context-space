// The face of the Moon. How high it is, when each place last changed and where lava lies was worked out beforehand.

fn height(at: Ground) -> f32 { return rise(at) * state.relief; }
fn slope(at: Ground) -> vec2f { return rise_slope(at) * state.relief; }

fn ground(at: Ground) -> Surface {
  let dark = lava(at);
  // in million years
  let ago = rise_ago(at) * 1e-6;
  // broken rock is bright at first, and darkens in some hundred million years
  let fresh = exp(-max(ago, 0.0) / 90.0) * (1.0 - dark);
  var s = plain(mix(vec3f(0.135, 0.128, 0.118) * (1.0 + 0.75 * fresh), vec3f(0.052, 0.054, 0.060), dark), at.normal);
  s.rough = 1.0;
  // the lines go round the Moon, and the ground lifts them
  let round_ = asin(clamp(at.up.z, -1.0, 1.0));
  s.rule = vec2f(round_ * KM * 1000.0 + 5.0 * at.height, 1e30);
  // the crust itself is as old as the day on which it closed, and that was no blow
  let struck = select(0.0, molten(ago), state.age + ago < state.hard - 1.0) * (0.80 + 0.30 * noise(at.up * 13.0));
  if (struck > 0.004) {
    s.colour *= 1.0 - 0.95 * eased(0.0, 0.30, struck);
    s.glow = embers(struck) * 0.6 * struck * sqrt(struck) * (0.35 + 0.65 * clamp(dot(at.up, to_eye(at.up)), 0.0, 1.0));
  }
  if (state.heat > 0.0) {
    let melt = melt_at(at.up);
    s.colour *= 1.0 - 0.8 * melt.w;
    s.glow += melt.rgb * (0.30 + 0.70 * clamp(dot(at.up, to_eye(at.up)), 0.0, 1.0));
  }
  return s;
}

/// How molten rock shines through at a place, and how much of it lies bare. At first there is only a thin dark skin on it that
/// keeps breaking up. Then plates of light rock come up and grow together, and the cracks between them stay hot the longest.
fn melt_at(up: vec3f) -> vec4f {
  let bent = up + 0.05 * noise(up * 9.0);
  let large = cells(bent * 4.2);
  let small = cells(bent * 10.0 + 7.0);
  let gaps = vec2f(large.next - large.near, small.next - small.near);
  let torn = max(eased(0.18, 0.02, gaps.x), 0.6 * eased(0.16, 0.02, gaps.y));
  let sea = mix(blackbody(1150.0) * 0.4, blackbody(1650.0), torn) + blackbody(2100.0) * state.fresh;
  let wide = vec2f(0.20, 0.10) * state.heat;
  let crack = max(eased(wide.x, 0.2 * wide.x, gaps.x), 0.5 * eased(wide.y, 0.2 * wide.y, gaps.y)) * eased(0.0, 0.2, state.heat);
  return vec4f(mix(blackbody(1500.0) * crack, sea, state.bare), mix(crack, 1.0, state.bare));
}
