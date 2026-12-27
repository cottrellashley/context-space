// Light, in the measure that everything here is told in: 1 is what comes back from white chalk in full sunlight at the
// distance of the Earth. In that measure no form ever has to think of pi.

const PI: f32 = 3.14159265359;

/// The light of something that glows because it is hot, in kelvin. The face of the Sun, at 5,772, is 46,239 and white.
/// Lava at 1,400 is as bright as a stone in the shade, and only shines at night.
fn blackbody(kelvin: f32) -> vec3f {
  // Planck's law at three wavelengths that come closest to what the eye makes of the whole: 627, 542 and 436 nanometres
  let reach = vec3f(22950.0, 26560.0, 33000.0);
  let sun = exp(reach / 5772.0) - 1.0;
  return 46239.0 * sun / (exp(min(reach / max(kelvin, 1.0), vec3f(80.0))) - 1.0);
}

/// How bright a colour looks.
fn grey(colour: vec3f) -> f32 {
  return dot(colour, vec3f(0.2126, 0.7152, 0.0722));
}

/// How much of the light that dust or mist throws about comes this way. `turn` is the cosine of the angle that it is
/// turned by, 1 for straight on. `g` is how much it goes forwards: 0 for all ways alike, 0.6 for dust, 0.85 for mist.
fn scatter(turn: f32, g: f32) -> f32 {
  let d = max(1.0 + g * g - 2.0 * g * turn, 1e-4);
  return 0.25 * (1.0 - g * g) / (d * sqrt(d));
}

/// The same for clear air, whose molecules throw light forwards and back alike.
fn scatter_air(turn: f32) -> f32 {
  return 0.1875 * (1.0 + turn * turn);
}

/// How much light a smooth face throws back. `facing` is the cosine of the angle to it, `straight` what it throws back
/// to someone right in front: 0.02 for water, 0.04 for most things, the colour itself for metal.
fn mirrored(facing: f32, straight: vec3f) -> vec3f {
  let m = 1.0 - clamp(facing, 0.0, 1.0);
  return straight + (1.0 - straight) * (m * m) * (m * m) * m;
}

/// Where a ray enters and leaves a ball round the middle. The second is less than the first when it misses.
fn through_ball(origin: vec3f, toward: vec3f, radius: f32) -> vec2f {
  // the nearest point is found first, which stays exact when the ball is far away
  let b = dot(origin, toward);
  let off = origin - b * toward;
  let h = radius * radius - dot(off, off);
  if (h < 0.0) { return vec2f(1.0, -1.0); }
  let r = sqrt(h);
  return vec2f(-b - r, -b + r);
}

/// The same for a box round the middle, given by half its sides.
fn through_box(origin: vec3f, toward: vec3f, half_sides: vec3f) -> vec2f {
  let inverse = 1.0 / select(toward, vec3f(1e-12), abs(toward) < vec3f(1e-12));
  let a = (-half_sides - origin) * inverse;
  let b = (half_sides - origin) * inverse;
  let near = min(a, b);
  let far = max(a, b);
  return vec2f(max(near.x, max(near.y, near.z)), min(far.x, min(far.y, far.z)));
}
