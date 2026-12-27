// How a shrub stands, moves and looks.

struct Grown { at: vec3f, normal: vec3f, inner: f32 }

/// `at` is a corner of the dome. `own` is a number that belongs to this shrub alone, from 0 to 1.
fn shrub_place(at: vec3f, out: vec3f, radius: f32, own: f32, beat: f32) -> Grown {
  let a = own * 6.2831853; let c = cos(a); let s = sin(a); let tall = mix(0.62, 1.15, fract(own * 17.31));
  let turned = vec3f(at.x * c - at.y * s, at.x * s + at.y * c, at.z * tall); let n = normalize(vec3f(out.x * c - out.y * s, out.x * s + out.y * c, out.z / tall + 0.15));
  // the wind moves the whole shrub slowly and its sprays quickly. All of it repeats after sixteen seconds
  let t = beat * 6.2831853 / 16.0; let w = at.z * at.z * 0.05 * (sin(t * 5.0 + own * 40.0) + 0.6 * sin(t * 11.0 + own * 90.0)) + 0.012 * sin(t * 37.0 + at.x * 9.0 + own * 55.0) * at.z;
  return Grown((turned + vec3f(w * 0.4, -w, 0.0)) * radius, n, clamp(length(at * vec3f(1.0, 1.0, 1.25)), 0.0, 1.0));
}

fn shrub_surface(leaf: vec4f, n: vec3f, own: f32, inner: f32, high: f32) -> Surface {
  // mastic is deep green, burnet is greyish and brown at the end of a dry summer
  let sort_ = fract(own * 7.77); let green = mix(vec3f(0.040, 0.062, 0.020), vec3f(0.066, 0.088, 0.030), fract(own * 31.7)); let dry = mix(vec3f(0.115, 0.100, 0.058), vec3f(0.095, 0.105, 0.062), fract(own * 13.1));
  var colour = mix(green, dry, step(0.62, sort_)) * (0.62 + 1.0 * leaf.r); colour = mix(colour, vec3f(0.10, 0.075, 0.05), leaf.b);
  var s = plain(colour, n); s.rough = 0.62; s.through = colour * vec3f(1.1, 1.25, 0.5) * (1.0 - leaf.b) * 0.9; s.open = clamp(0.22 + 0.80 * inner * inner * (0.45 + 0.55 * clamp(high * 1.4, 0.0, 1.0)), 0.1, 1.0); s.cover = leaf.a; return s;
}
