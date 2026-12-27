// The stars as a hand draws them on a dark page: points of chalk, and for the brightest ones four fine rays.

struct StarMark { size: f32, light: f32, rays: f32 }

/// How large and how bright a star is drawn, by its magnitude. Sizes are in fine lines of the page.
fn star_spark(magnitude: f32) -> StarMark {
  if (magnitude > 7.99) { return StarMark(0.62, 0.30, 0.0); }       // the dust of the Milky Way
  let b = clamp((6.5 - magnitude) / 8.0, 0.0, 1.0); return StarMark(0.62 + 3.4 * b * b, clamp(0.36 + 0.13 * (6.0 - magnitude), 0.20, 1.0), eased(2.2, 0.0, magnitude));
}
/// `bv` is how much redder than blue-white it is, from -0.4 to 2.
fn star_colour(bv: f32) -> vec3f {
  return mix(mix(vec3f(0.72, 0.84, 1.12), vec3f(1.0, 0.95, 0.84), eased(-0.2, 0.65, bv)), vec3f(1.10, 0.74, 0.46), eased(0.6, 1.8, bv));
}
