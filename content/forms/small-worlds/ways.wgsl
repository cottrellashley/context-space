// The ways of the worlds, and of the rubble that was thrown out where two of them met.

const SWAYS = 7u;
const BITS = 48u;

fn path(bit: Bit, after: f32) -> Way {
  if (bit.index >= WORLDS * SWAYS) { return rubble(bit, after); }
  let j = bit.index / SWAYS;
  let q = bit.index % SWAYS;
  let sways = swaying();
  var r = round_of(j, sways);
  // a way that is all but round is drawn once
  let many = eased(0.002, 0.008, r.out * r.half) * sways;
  if (r.heavy <= 0.0 || (q > 0u && many <= 0.0)) { return Way(GONE, 0.0, vec3f(0.0)); }
  let turned = f32(q) / f32(SWAYS);
  r.near += turned;
  r.node += turned;
  let at = place_on(r, after / year_of(r.half));
  let far = length(at);
  let mine = j == state.earth;
  let stone = select(vec3f(0.95, 0.80, 0.60), vec3f(0.55, 1.0, 1.7), mine);
  let here = (0.40 + 0.75 * sqrt(r.heavy)) * mix(1.0, 0.24 + 0.22 * r.heavy, many) * select(1.0, many, q > 0u);
  return Way(at / state.au, here, stone * lamp.light * mix(1.3, 0.5, many) / max(far, 0.3));
}

/// Rock that was thrown out flies on by itself, each bit on an ellipse of its own. All of them come back to where they set
/// out from, so the ways of the rubble cross there.
fn rubble(bit: Bit, after: f32) -> Way {
  let n = bit.index - WORLDS * SWAYS;
  let gone = Way(GONE, 0.0, vec3f(0.0));
  let m = meet_of(n / BITS);
  let left = lasts(m.ago);
  if (left < 0.03) { return gone; }
  // thrown out in every direction, about as fast as it takes to get away from the new world
  let z = bit.chance.x * 2.0 - 1.0;
  let a = bit.chance.y * TAU;
  let toward = vec3f(sqrt(max(1.0 - z * z, 0.0)) * vec2f(cos(a), sin(a)), z);
  let speed = m.moved + toward * 2.36 * pow(m.heavy, 1.0 / 3.0) * (0.25 + 1.0 * bit.chance.z * bit.chance.z);
  let r = length(m.at);
  let half = 1.0 / (2.0 / r - dot(speed, speed) / PULL);
  if (half <= 0.0 || half > 8.0) { return gone; }
  let h = cross(m.at, speed);
  let e3 = cross(speed, h) / PULL - m.at / r;
  let out = max(length(e3), 1e-4);
  let near = e3 / out;
  let side = cross(normalize(h), near);
  let start = atan2(dot(m.at, speed) / sqrt(PULL * half), 1.0 - r / half);
  let t = max(m.ago + after, 0.0);
  let e = circle(round_middle((start - out * sin(start)) / TAU + t / year_of(half), out));
  let at = half * ((e.x - out) * near + sqrt(max(1.0 - out * out, 0.0)) * e.y * side);
  let glow = molten(m.ago);
  let here = (0.08 + 0.28 * bit.chance.z) * left * (0.5 + sqrt(m.heavy));
  return Way(at / state.au, here, mix(0.10 * lamp.light * vec3f(1.0, 0.8, 0.6), embers(glow), glow));
}

/// How much of the rubble is still there. The worlds sweep it up in some ten thousand years.
fn lasts(ago: f32) -> f32 { return select(exp(-ago / max(1.5e4, 0.45 * abs(now.pace))), 0.0, ago < 0.0); }

/// How many years long a stroke is. It grows into the whole way round when a world goes round too quickly to be followed.
fn stay(bit: Bit) -> f32 {
  if (bit.index >= WORLDS * SWAYS) {
    let m = meet_of((bit.index - WORLDS * SWAYS) / BITS);
    let year = year_of(length(m.at));
    return clamp(max(0.5 * m.ago, 0.3 * abs(now.pace)), 0.02 * year, year);
  }
  let year = year_of(round_of(bit.index / SWAYS, swaying()).half);
  return year * mix(0.42, 1.0, hurry(year));
}
