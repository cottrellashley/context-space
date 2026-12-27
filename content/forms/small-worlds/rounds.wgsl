// Where the small worlds are. Lengths are in au and times in years, so that a world at 1 au goes round once in 1.

const WORLDS = 24u;
const MEETS = 19u;
/// The pull of the Sun, in au and years.
const TAU: f32 = 6.283185307;
const PULL = 39.4784176;

/// The way of a world round the star. Angles are in turns.
struct Round {
  half: f32,
  out: f32,
  steep: f32,
  heavy: f32,
  node: f32,
  near: f32,
  /// How far round it is at the date.
  at: f32,
}

/// Cosine and sine of an angle in turns. A chip may give them with an error of a two-thousandth, which is a hundred times the
/// width of the Earth here. This is as exact as its numbers are.
fn circle(turns: f32) -> vec2f {
  let quarter = round(turns * 4.0);
  let x = (turns - quarter * 0.25) * TAU;
  let q = x * x;
  let s = x * (1.0 - q / 6.0 * (1.0 - q / 20.0 * (1.0 - q / 42.0 * (1.0 - q / 72.0))));
  let c = 1.0 - q * 0.5 * (1.0 - q / 12.0 * (1.0 - q / 30.0 * (1.0 - q / 56.0)));
  let k = i32(quarter) & 3;
  let one = select(vec2f(c, s), vec2f(-s, c), (k & 1) == 1);
  return select(one, -one, k >= 2);
}

/// What is left of a number when all whole ones are taken off. It goes through a whole number of steps, so that a chip that adds
/// in another order cannot mix the large part in again.
fn left_over(x: f32) -> f32 { return f32(u32(fract(x) * 16777216.0)) / 16777216.0; }

/// From one angle to another by the shorter way, in turns.
fn shorter(a: f32, b: f32) -> f32 { return fract(b - a + 0.5) - 0.5; }

/// The way of a world at the date, and how it is on average over the time around, by `evened`.
fn round_of(j: u32, evened: f32) -> Round {
  let a = (state.row * WORLDS + j) * 3u;
  let one = orbits(a);
  var two = orbits(a + WORLDS * 3u);
  let from_ = orbits(a + 1u);
  var to_ = orbits(a + 1u + WORLDS * 3u);
  let mean_a = orbits(a + 2u);
  var mean_b = orbits(a + 2u + WORLDS * 3u);
  if (two.w <= 0.0) { two = one; to_ = from_; mean_b = mean_a; }
  let shape = mix(mix(one.xyz, two.xyz, state.part), mix(mean_a.xyz, mean_b.xyz, state.part), evened);
  // whole turns, times a whole number of steps: what is over a turn falls away, and nothing is rounded
  let whole = f32((u32(from_.w) * state.steps) & 0xffffffu) / 16777216.0;
  let at = fract(from_.z + whole + from_.w * state.rest / 16777216.0 + (to_.z - from_.z) * state.part);
  return Round(
    shape.x, shape.y, shape.z, mix(one.w, two.w, state.part),
    from_.x + shorter(from_.x, to_.x) * state.part, from_.y + shorter(from_.y, to_.y) * state.part, at,
  );
}

/// Kepler's equation: how far round the middle of the ellipse, for an even count from the nearest point. Both in turns.
fn round_middle(mean: f32, out: f32) -> f32 {
  let m = fract(mean + 0.5) - 0.5;
  let less = out / TAU;
  var e = m + less * circle(m).y;
  for (var k = 0; k < 5; k++) {
    let c = circle(e);
    e -= (e - less * c.y - m) / (1.0 - out * c.x);
  }
  return e;
}

/// Where a world is so many turns after the date.
fn place_on(r: Round, after: f32) -> vec3f {
  let e = circle(round_middle(r.at - r.near + after, r.out));
  let p = r.half * vec2f(e.x - r.out, sqrt(1.0 - r.out * r.out) * e.y);
  let w = circle(r.near - r.node);
  let q = vec2f(w.x * p.x - w.y * p.y, w.y * p.x + w.x * p.y);
  let n = circle(r.node);
  let s = circle(r.steep / TAU);
  return vec3f(n.x * q.x - n.y * s.x * q.y, n.y * q.x + n.x * s.x * q.y, s.y * q.y);
}

/// How long it takes to go round once.
fn year_of(half: f32) -> f32 { return half * sqrt(half); }

/// 0 while a world can be followed on its way, and 1 when it goes round too quickly for that.
fn hurry(year: f32) -> f32 { return eased(0.4, 3.0, abs(now.pace) / year); }

/// 0 while the long axes stand still to the eye, and 1 when they turn too quickly to follow. They turn once in 50,000 years or so.
fn swaying() -> f32 { return eased(9.0, 11.0, log(max(abs(now.pace), 1.0))); }

/// Two worlds that met, and how many years ago. Less than 0 is still to come.
struct Meet { at: vec3f, heavy: f32, moved: vec3f, world: u32, ago: f32 }
fn meet_of(m: u32) -> Meet {
  let a = meets(m * 3u);
  let b = meets(m * 3u + 1u);
  let c = meets(m * 3u + 2u);
  // to the day beside a meeting, and to a few years when it is long ago or far off. The long times are taken from one another
  // as whole numbers, because a chip may add in another order than it is told to, and the days would be lost
  let ago = select(f32(i32(c.z) - i32(state.until)) + state.gone, -state.left, c.z == state.next);
  return Meet(a.xyz, a.w, b.xyz, u32(c.x), ago);
}

/// How bright a blow still is, 1 to 0. Rock stays molten for a few hundred years. When far more goes by in a second, the
/// blow stands for a moment all the same, so that no meeting is missed.
fn molten(ago: f32) -> f32 {
  return select(exp(-ago / max(300.0, 0.30 * abs(now.pace))), 0.0, ago < 0.0);
}

/// The colour of rock that cools down. It is far brighter than all else here, and an eye that takes it in sees it like this.
fn embers(glow: f32) -> vec3f {
  let hot = blackbody(mix(1300.0, 2100.0, glow));
  return hot / max(grey(hot), 1e-9) * mix(0.2, 1.1, glow);
}
