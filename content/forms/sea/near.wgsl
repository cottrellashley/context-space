// The sea from close by: a level face, and through it the floor, for as deep as light goes. How high it stands follows from
// the date, so in the last ice age the coast lies far out.

/// What clear sea water takes from each colour in a metre. Red goes first, which is why shallow water is green and deep
/// water is blue.
const TAKES = vec3f(0.34, 0.062, 0.036);
/// What deep water sends back of the light that falls on it.
const DEEP = vec3f(0.0006, 0.0085, 0.034);
const SAND = vec3f(0.470, 0.420, 0.310);
const STONES = vec3f(0.230, 0.215, 0.170);
/// Meadows of sea grass, which grow between 3 and 35 metres down and look nearly black from above.
const GRASS = vec3f(0.030, 0.048, 0.026);
/// The way that the summer wind blows here, to the east and the north. Its waves lie across it.
const BLOWS = vec2f(-0.2425, -0.9701);

fn height(at: Ground) -> f32 {
  return state.level;
}

fn ground(at: Ground) -> Surface {
  let deep = state.level - rise(at);
  // where the land is higher there is no water to see
  let down = max(deep, 0.0);
  let steep = length(rise_slope(at));
  let wide = grain(at.metres, 128.0, 0.6, at.step, 6);
  let meadow = eased(0.02, 0.10, wide.high) * eased(2.5, 5.0, down) * eased(36.0, 24.0, down) * eased(0.5, 0.2, steep);
  let stony = eased(0.12, 0.35, steep + wide.high * 0.3) * eased(12.0, 2.0, down);
  let bed = mix(mix(SAND, STONES, stony), GRASS, meadow) * (1.0 + 0.3 * wide.high);
  // light goes down to the floor and up again, on a slant
  let left = exp(-TAKES * down * 2.3);
  let colour = bed * left + DEEP * (1.0 - left);

  var s = plain(colour, at.up);
  s.rough = 0.25;
  s.hand = WATER;
  // rows of waves lie across the wind, and by the shore they run along it
  let e = east_of(at);
  let along = dot(at.metres, e * BLOWS.x + cross(at.up, e) * BLOWS.y);
  s.rule = vec2f(along, log2(down + 0.35) * 6.0);
  return s;
}

fn east_of(at: Ground) -> vec3f {
  return normalize(vec3f(-at.up.y, at.up.x, 1e-6));
}
