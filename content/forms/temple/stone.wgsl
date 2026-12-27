// The stones of the temple. Each knows when it was set, when it fell and where it lay, so any year can be shown.

struct Stone {
  middle: vec3f, seed: f32,
  set_: f32, gone: f32, back: f32, until: f32,
  lay: vec3f, a: f32,
  roll: vec3f, b: f32,
}

fn rolled(p: vec3f, r: vec3f) -> vec3f {
  let c = cos(r); let s = sin(r);
  let x = vec3f(p.x, c.x * p.y - s.x * p.z, s.x * p.y + c.x * p.z);
  let y = vec3f(c.y * x.x + s.y * x.z, x.y, c.y * x.z - s.y * x.x);
  return vec3f(c.z * y.x - s.z * y.y, s.z * y.x + c.z * y.y, y.z);
}

struct Placed { at: vec3f, normal: vec3f, here: bool, down: f32, made: f32 }

/// How long, in years, a stone takes to be let down into its place, or to fall. Long enough to be seen when time runs.
const LOWER = 0.012;
/// In the drawn world a stone is not let down. It is drawn in its place: first as lines, then with its colour.
const DRAWING = 0.09;

fn stone_place(s: Stone, corner_: vec3f, normal: vec3f, year: f32, drawn: bool) -> Placed {
  let slow = select(LOWER, DRAWING, drawn);
  let again = year >= s.back - slow; let since = select(s.set_, s.back, again);
  let standing = year >= since - slow && (again || year < s.gone); let lying = !again && year >= s.gone && year < s.until;
  var o = Placed(vec3f(0.0), normal, standing || lying, 0.0, 1.0); if (!o.here) { return o; }
  // the sea wind wears the edges away
  let age = clamp((year - s.set_) / 2465.0, 0.0, 1.0); var p = corner_;
  let place = (s.middle + corner_) * 2.6 + s.seed * 40.0; let bite = bumps(place, FAR_ROUND); let inward = normalize(corner_ * vec3f(1.0, 1.0, 0.7) + 1e-4);
  p -= inward * age * (0.05 * eased(0.12, 0.6, bite.w) + 0.006 * (0.5 + bumps(place * 3.1, FAR_ROUND).w));
  if (lying) {
    let t = eased(0.0, LOWER, year - s.gone); let r = s.roll * t;
    o.at = mix(s.middle, s.lay, vec3f(t, t, t * t)) + rolled(p, r); o.normal = rolled(normal, r); o.down = t; return o;
  }
  let t = clamp((since - year) / slow, 0.0, 1.0); o.at = s.middle + p; if (drawn) { o.made = 1.0 - t; } else { o.at.z += 5.0 * t * t; } return o;
}

/// The marble comes from Agrileza, four kilometres away. It is white with faint grey bands, and holds no iron, so it does
/// not turn gold with age as the marble of Athens does.
fn stone_surface(local: vec3f, seed: f32, kind: f32, normal: vec3f, age: f32, up: vec3f, step: f32, wet: f32) -> Surface {
  let r = random_of(u32(seed * 65535.0), 3u); let p = local + r * 37.0; let worn = sqrt(clamp(age / 2465.0, 0.0, 1.0));
  let tilt = normalize(vec3f(r.x - 0.5, r.y - 0.5, 1.4)); let warp = bumps(p * 1.4, FAR_ROUND);
  let band = bumps(vec3f(dot(p, tilt) * 7.0 + warp.w * 1.6, p.xy * 0.35), FAR_ROUND).w * seen_at(0.14, step) + 0.5 * bumps(vec3f(dot(p, tilt) * 23.0 + warp.w * 4.0, p.xy * 0.8), FAR_ROUND).w * seen_at(0.04, step);
  let face = grain(p, 0.42, 0.62, step, 9); let fine = grain(p, 0.03, 0.7, step, 4);
  var s = plain(vec3f(0.71, 0.69, 0.655), normal); s.rough = 0.55;
  if (kind > 2.5) {
    // grey and yellow limestone of the older temple, and the fill between the walls
    let c = cells(p * 9.0); let pit = eased(0.35, 0.1, c.near) * seen_at(0.11, step);
    let earth = kind > 3.5; var base = mix(vec3f(0.46, 0.39, 0.28), vec3f(0.52, 0.49, 0.43), r.z); if (earth) { base = mix(vec3f(0.25, 0.19, 0.12), vec3f(0.36, 0.31, 0.22), eased(-0.3, 0.3, face.high)); }
    base = mix(base, vec3f(0.50, 0.47, 0.42), worn * 0.4);
    s.colour = base * (1.0 + 0.55 * face.high + 0.25 * fine.high) * (1.0 - 0.45 * pit); let bend = face.slope * 0.28 + fine.slope * 0.05; s.normal = normalize(normal - (bend - normal * dot(bend, normal)));
    s.rough = 0.95; s.open = clamp(0.92 + 0.5 * face.high - 0.4 * pit, 0.3, 1.0); return s;
  }
  var stone = s.colour * (0.95 + 0.10 * r.x) * mix(vec3f(1.0), vec3f(0.76, 0.80, 0.84), eased(0.02, 0.5, band) * (0.25 + 0.4 * r.z));
  // what two thousand years do: pits, a grey crust where rain does not reach, and lichen where it does
  let c = cells(p * vec3f(24.0, 24.0, 17.0)); let pit = eased(0.42, 0.12, c.near) * eased(0.35, 0.8, c.own.x) * seen_at(0.04, step) * worn;
  let rain = eased(-0.25, 0.55, normal.z + 0.5 * face.high); let crust = eased(0.02, 0.45, face.high + 0.35 * warp.w - 0.25 * normal.z) * worn;
  stone = mix(stone, stone * vec3f(0.90, 0.85, 0.76), worn * (0.55 + 0.45 * r.y)); stone *= 1.0 - 0.34 * crust; stone *= 1.0 - 0.35 * pit;
  let l = cells(p * 3.3 + warp.xyz * 0.12); let spot_ = eased(0.34, 0.2, l.near + 0.16 * fine.high) * eased(0.72, 0.9, l.own.y) * worn * seen_at(0.1, step);
  stone = mix(stone, mix(vec3f(0.42, 0.40, 0.35), vec3f(0.50, 0.33, 0.10), step_up(0.8, l.own.z)), spot_ * 0.6 * rain);
  // colour was brushed on the parts above the beam. It wore off in some hundred years
  if (kind > 0.5) {
    let left = clamp(1.15 - age / 420.0 + 0.6 * face.high, 0.0, 1.0); let paint_ = select(vec3f(0.030, 0.085, 0.27), vec3f(0.33, 0.055, 0.035), kind > 1.5) * (0.92 + 0.3 * fine.high);
    stone = mix(stone, paint_, left * 0.94);
  }
  let bend = (face.slope * 0.30 + c.toward * pit * 6.0) * worn + fine.slope * mix(0.012, 0.07, worn);
  s.colour = stone * (1.0 + 0.10 * face.high * worn + 0.05 * fine.high); s.normal = normalize(normal - (bend - normal * dot(bend, normal))); s.rough = mix(0.5, 0.88, worn);
  s.open = clamp(1.0 - 0.5 * pit + 0.35 * face.high * worn, 0.35, 1.0); return s;
}
fn step_up(edge: f32, x: f32) -> f32 { return select(0.0, 1.0, x >= edge); }
