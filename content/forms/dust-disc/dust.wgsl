
// The dust itself: what a short stretch of a line of sight takes from the light, and what it sends to the eye.

/// Bare rock inside the snow line, and ice on it outside.
fn colour_at(r: f32) -> vec3f {
  return mix(vec3f(0.92, 0.57, 0.31), vec3f(0.94, 0.80, 0.66), smoothstep(state.edge.w * 0.7, state.edge.w * 2.2, r));
}

/// The same as `bell` for the thin gas that rises off the face, which gives way more slowly.
fn thin(z: f32, half: f32, wide: f32) -> f32 {
  let a = z - half;
  let b = z + half;
  let high = 1.0 - exp(-0.7 * abs(vec2f(a, b)) / wide);
  if (half < 0.05 * wide) { return exp(-0.7 * abs(z) / wide) / wide; }
  return (sign(b) * high.y - sign(a) * high.x) / (1.4 * half);
}

/// How much dust lies between a point and the star.
fn sun_dust(p: vec3f) -> f32 {
  let r = length(p.xy);
  let high = pow(min(abs(p.z) / (r * HIGHEST), 1.0), 0.6667);
  return exp(shade(vec3f(atan2(p.y, p.x) / TAU, inside(high, 24.0), inside(out_at(r), 128.0))).x);
}

/// How much of a light still falls on the dust of a stretch, as the eye sees it: the near end counts more, because the
/// dust hides what lies behind it. `a` and `b` are the dust that the light has gone through at the near and at the far
/// end, and `hides` is what the stretch hides. All three grow in step with the dust, so the sum over the stretch is known
/// exactly, and a long stretch is as right as many short ones.
fn falls(a: vec3f, b: vec3f, hides: vec3f) -> vec3f {
  let d = hides + b - a;
  let sum = select((exp(-a) - exp(-b - hides)) / d, exp(-0.5 * (a + b + hides)), abs(d) < vec3f(1e-2));
  return sum * select(hides / (1.0 - exp(-hides)), 1.0 + 0.5 * hides, hides < vec3f(1e-2));
}

fn medium(s: Stretch) -> Medium {
  let p = s.at * state.au;
  let r = length(p.xy);
  let u = out_at(r);
  if (u <= 0.0 || u >= 1.0) { return nothing(); }
  let round_ = atan2(p.y, p.x) / TAU;
  let c = column(vec2f(round_, inside(u, 384.0)));
  let wide = c.z * r;
  let half = 0.5 * s.long * state.au * abs(s.toward.z);
  let fine = c.x * (bell(p.z, half, wide) + THIN * thin(p.z, half, wide));
  // pebbles have sunk to the middle
  let pebbles = 2.0 * c.y * bell(p.z, half, 0.08 * wide);
  if ((fine + pebbles) * s.long * state.au < 1e-5) { return nothing(); }

  let takes = fine * TAKES;
  let peb_takes = pebbles * TAKES;
  let hides = (takes + peb_takes) * s.long * state.au;
  // how much dust the light goes through on its way to both ends of the stretch, from the star and from straight above
  let ends = 0.5 * s.long * state.au * s.toward;
  let sun_a = sun_dust(p - ends) * TAKES;
  let sun_b = sun_dust(p + ends) * TAKES;
  let up_a = c.x * above(abs(p.z - ends.z) / wide) * TAKES;
  let up_b = c.x * above(abs(p.z + ends.z) / wide) * TAKES;
  let toward = -normalize(p);
  let turn = dot(s.toward, -toward);

  // the star, through the dust on the way, and thrown from grain to grain a few times
  var thrown = vec3f(0.0);
  var much = 1.0;
  var deep = 1.0;
  var ahead = 1.0;
  for (var k = 0; k < 3; k++) {
    thrown += much * falls(sun_a * deep, sun_b * deep, hides) * (0.72 * scatter(turn, 0.62 * ahead) + 0.28 * scatter(turn, -0.22 * ahead));
    much *= 0.35;
    deep *= 0.25;
    ahead *= 0.45;
  }
  let light = sunlight(s.at);
  let colour = colour_at(r);
  var gives = light * (thrown + falls(0.5 * up_a, 0.5 * up_b, hides) * 0.01) * colour;
  // a hot star near by lights one side of the disc
  if (state.neighbour > 0.0) {
    let hot = vec3f(0.62, 0.86, 1.35) * state.neighbour;
    let side = select(0.0, 1.0, p.z > 0.0);
    gives += hot * colour
      * (side * falls(up_a / NEIGHBOUR.z, up_b / NEIGHBOUR.z, hides) * scatter(dot(s.toward, -NEIGHBOUR), 0.5) * 1.6 + falls(0.3 * up_a, 0.3 * up_b, hides) * 0.047);
  }
  // its own heat, which is seen only close to the star
  gives += blackbody(clamp(290.0 / sqrt(r), 10.0, 1500.0));
  gives += warmth(p, state.first, state.glows.x) + warmth(p, state.second, state.glows.y);

  let peb_light = light * colour * vec3f(0.80, 0.62, 0.48)
    * (falls(0.16 * sun_a, 0.16 * sun_b, hides) * (0.09 + 0.31 * scatter(turn, 0.35)) + 0.04 * falls(0.4 * up_a, 0.4 * up_b, hides));
  // told for each 1 of this space
  return Medium((takes + peb_takes) * state.au, (takes * gives + peb_takes * peb_light) * state.au);
}

/// Where the light of the hot neighbour comes from.
const NEIGHBOUR: vec3f = vec3f(-0.5495, 0.6194, 0.5594);

/// A growing planet is hot, and lights the dust round it. While it is a ring to the eye, so is its light.
fn warmth(p: vec3f, planet: vec4f, glow: f32) -> vec3f {
  if (glow <= 0.0) { return vec3f(0.0); }
  let a = planet.y * TAU;
  let off = p - planet.x * vec3f(cos(a), sin(a), 0.0);
  let d = dot(off, off);
  // the nearest of it is left to the planet itself, because it is too small for a line of sight to meet it every time
  let near = exp(-d / (0.005 * planet.x * planet.x)) / (d + 4e-4 * planet.x * planet.x);
  return vec3f(1.0, 0.42, 0.16) * glow * 0.25 * near * (1.0 - smoothstep(0.02, 0.1, planet.z));
}

/// Long steps where there is nothing, and short ones on the lit face, where the light changes quickest.
fn stride(at: vec3f, toward: vec3f) -> f32 {
  let p = at * state.au;
  let r = max(length(p.xy), 0.03);
  let h = thick_at(r) * r;
  let over = abs(p.z) - 4.4 * h;
  let flat = length(toward.xy);
  let steep = abs(toward.z);
  if (over > 0.0) {
    // the disc gets thicker outwards, so a line that runs outwards may meet it sooner
    let rises = 5.5 * thick_at(r + over) * flat;
    // close to the star even the thin gas is bright, and it begins all at once
    let near = select(1e9, 0.06 * r / max(flat, 0.02), r < 2.0 * state.edge.x);
    return min(max(over / (steep + rises), 0.4 * h), near) / state.au;
  }
  return min(0.4 * h / max(steep, 0.02), 0.08 * r / max(flat, 0.02)) / state.au;
}
