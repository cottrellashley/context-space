// The face of the Moon. How high it is, when each place last changed and where lava lies was worked out beforehand.

fn height(at: Ground) -> f32 { return rise(at.up) * state.relief; }

fn ground(at: Ground) -> Surface {
  let dark = lava(at.up);
  let ago = rise_ago(at.up);
  // broken rock is bright at first, and darkens in some hundred million years
  let fresh = exp(-max(ago, 0.0) / 90.0) * (1.0 - dark);
  var s = plain(mix(vec3f(0.135, 0.128, 0.118) * (1.0 + 0.75 * fresh), vec3f(0.052, 0.054, 0.060), dark), at.normal);
  s.rough = 1.0;
  // the lines go round the Moon, and the ground lifts them
  let round_ = asin(clamp(at.up.z, -1.0, 1.0));
  s.rule = vec2f(round_ * KM * 1000.0 + 5.0 * at.height, 1e30);
  // molten rock is dark where it has cooled a little, and brighter where it still turns over
  // the crust itself is as old as the day on which it closed, and that was no blow
  let struck = select(0.0, molten(ago), state.age + ago < state.hard - 1.0);
  let glow = max(struck, open_at(at.up)) * (0.80 + 0.30 * noise(at.up * 13.0));
  if (glow > 0.004) {
    s.colour *= 1.0 - 0.95 * eased(0.0, 0.30, glow);
    s.glow = embers(glow) * 0.6 * glow * sqrt(glow) * (0.35 + 0.65 * clamp(dot(at.up, to_eye(at.up)), 0.0, 1.0));
  }
  return s;
}

/// How much light comes through the crust at a place, 0 to 1. While the Moon was young all of it was molten. Plates of rock came
/// up and grew together, and the cracks between them stayed hot the longest.
fn open_at(up: vec3f) -> f32 {
  if (state.heat <= 0.0) { return 0.0; }
  let bent = up + 0.05 * noise(up * 9.0);
  let gap = 0.75 * state.heat;
  var open = 0.0;
  for (var i = 0; i < 2; i++) {
    let c = cells(bent * array(3.6, 9.0)[i] + 7.0 * f32(i));
    let wide = c.next - c.near;
    open = max(open, max(eased(gap * 0.45, gap * 0.1, wide), 0.30 * eased(0.0, 0.5, state.heat) * eased(gap * 1.7, gap * 0.5, wide)));
  }
  return open * eased(0.02, 0.20, state.heat);
}
