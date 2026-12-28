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
  let here = near_by() * (0.40 + 0.75 * sqrt(r.heavy)) * mix(1.0, 0.24 + 0.22 * r.heavy, many) * select(1.0, many, q > 0u);
  return Way(at / state.au, here, stone * lamp.light * mix(1.3, 0.5, many) / max(far, 0.3));
}

/// Rock that was thrown out flies on by itself, each bit on an ellipse of its own. All of them come back to where they set
/// out from, so the ways of the rubble cross there.
struct Flight {
  half: f32,
  out: f32,
  near: vec3f,
  side: vec3f,
  /// Where it set out from, counted evenly from the nearest point, in turns.
  start: f32,
}

/// A bit of rubble is thrown out in some direction, about as fast as it takes to get away from the new world. `half` is 0
/// for one that never comes back, or flies so far out that it is left away.
fn flight_of(bit: Bit, m: Meet) -> Flight {
  let z = bit.chance.x * 2.0 - 1.0;
  let toward = vec3f(sqrt(max(1.0 - z * z, 0.0)) * circle(bit.chance.y), z);
  let speed = m.moved + toward * 2.36 * pow(m.heavy, 1.0 / 3.0) * (0.25 + bit.chance.z * bit.chance.z);
  let r = length(m.at);
  let half = 1.0 / (2.0 / r - dot(speed, speed) / PULL);
  let h = cross(m.at, speed);
  let lean = cross(speed, h) / PULL - m.at / r;
  let out = max(length(lean), 1e-4);
  let near = lean / out;
  let e = atan2(dot(m.at, speed) / sqrt(PULL * max(half, 1e-3)), 1.0 - r / half);
  return Flight(select(0.0, half, half > 0.0 && half < 3.2 && out < 0.66), out, near, cross(normalize(h), near), (e - out * sin(e)) / TAU);
}

fn rubble(bit: Bit, after: f32) -> Way {
  let m = meet_of((bit.index - WORLDS * SWAYS) / BITS);
  let left = lasts(m.ago);
  let f = flight_of(bit, m);
  if (left < 0.03 || f.half <= 0.0) { return Way(GONE, 0.0, vec3f(0.0)); }
  let year = year_of(f.half);
  // the rounds since it set out are taken off first, or a long time would eat up a short one
  let e = circle(round_middle(f.start + left_over(m.ago / year) + max(after, -m.ago) / year, f.out));
  let at = f.half * ((e.x - f.out) * f.near + sqrt(max(1.0 - f.out * f.out, 0.0)) * e.y * f.side);
  let glow = molten(m.ago);
  let here = near_by() * (0.08 + 0.28 * bit.chance.z) * left * (0.5 + sqrt(m.heavy));
  return Way(at / state.au, here, mix(0.10 * lamp.light * vec3f(1.0, 0.8, 0.6), embers(glow), glow));
}

/// A way is as wide as the pen makes it. Close to a world that would be far too wide, so there the ways give way to the world.
/// Before that they come up out of the last gas.
fn near_by() -> f32 { return eased(0.03, 0.15, now.across * state.au) * eased(0.0, 1.0, state.clear); }

/// How much of the rubble is still there. The worlds sweep it up in some ten thousand years.
fn lasts(ago: f32) -> f32 { return select(exp(-ago / max(1.5e4, 0.45 * abs(now.pace))), 0.0, ago < 0.0); }

/// How many years long a stroke is. It grows into the whole way round when a world goes round too quickly to be followed.
fn stay(bit: Bit) -> f32 {
  if (bit.index >= WORLDS * SWAYS) {
    let m = meet_of((bit.index - WORLDS * SWAYS) / BITS);
    let year = year_of(max(flight_of(bit, m).half, 0.01));
    return clamp(max(0.5 * m.ago, 0.3 * abs(now.pace)), 0.02 * year, year);
  }
  let year = year_of(round_of(bit.index / SWAYS, swaying()).half);
  return year * mix(0.42, 1.0, hurry(year));
}
