// Where dry grass stands on the headland, how it moves and how it looks.

struct Blade { at: vec3f, normal: vec3f, along: f32 }

/// How tall a tuft at this place is, in metres. 0 where none grows. `r` are three numbers that belong to the tuft.
fn grass_tall(q: vec2f, land: Land, high: f32, r: vec3f) -> f32 {
  let clump = bumps(vec3f(q * 0.32, 3.0), FAR_ROUND).w + 0.6 * bumps(vec3f(q * 0.9, 8.0), FAR_ROUND).w;
  let steep = eased(0.80, 0.93, land.slope.z); let shore = eased(5.0, 12.0, high);
  let much = steep * shore * (1.0 - land.built) * eased(-0.42, 0.30, clump + 0.25 * land.green) ;
  return select(0.0, (0.15 + 0.30 * r.y * r.y + 0.20 * clump) * mix(0.5, 1.0, much), r.x < 0.08 + 0.92 * much);
}

fn grass_place(root: vec2f, turn_: f32, lean: f32, along: f32, across: f32, tall: f32, r: vec3f, place: vec2f, beat: f32) -> Blade {
  let a = turn_ + r.z * 6.283; let d = vec2f(cos(a), sin(a)); let side = vec2f(-d.y, d.x);
  // gusts run over the ground with the wind. All of it repeats after sixteen seconds
  let t = beat * 6.2831853 / 16.0; let gust = sin(t * 4.0 + dot(place, vec2f(0.11, 0.35))) + 0.5 * sin(t * 9.0 + dot(place, vec2f(0.5, 0.9)) + r.x * 5.0) + 0.25 * sin(t * 31.0 + r.y * 60.0);
  let bend = lean * along * along; let push = vec2f(-0.05, -0.16) * (1.0 + 0.7 * gust) * along * along;
  let spin = vec2f(root.x * cos(r.z * 9.0) - root.y * sin(r.z * 9.0), root.x * sin(r.z * 9.0) + root.y * cos(r.z * 9.0));
  let flat_ = spin * 1.25 + d * bend + push + side * across; let z = along * (1.0 - 0.35 * lean * along);
  return Blade(vec3f(flat_ * tall, z * tall), normalize(vec3f(d * -0.5 + side * across * 6.0, 0.9)), along);
}

fn grass_surface(n: vec3f, along: f32, r: vec3f, own: f32) -> Surface {
  let straw = mix(vec3f(0.46, 0.345, 0.175), vec3f(0.36, 0.30, 0.19), r.x); let old = vec3f(0.30, 0.27, 0.235);
  var colour = mix(straw, old, eased(0.6, 1.0, r.y) * 0.8) * (0.55 + 0.6 * along) * (0.8 + 0.4 * own);
  var s = plain(colour, n); s.rough = 0.75; s.through = colour * vec3f(0.95, 0.85, 0.6) * 0.75; s.open = 0.30 + 0.70 * along; return s;
}
