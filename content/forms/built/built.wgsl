// Things made of parts, such as houses, ships and tools. Each part knows when it came, when it went and where it lay
// afterwards, so any year can be shown. A stone of a temple and a wheel of a cart are both parts.

struct Stone {
  middle: vec3f, seed: f32,
  set_: f32, gone: f32, back: f32, until: f32,
  lay: vec3f, colour: f32,       // three times eight bits, or below 0 when the asset has a surface of its own
  roll: vec3f, made_of: f32,     // what it is made of, as counted in OF in yard.ts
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

/// What a part looks like when the asset brings no surface of its own: one colour, and a little of the grain of what it is
/// made of. The hand that draws the world does the rest.
fn built_surface(colour: f32, of_: f32, local: vec3f, seed: f32, normal: vec3f, age: f32, step: f32) -> Surface {
  let c = u32(max(colour, 0.0)); let base = pow(vec3f(f32(c >> 16u), f32((c >> 8u) & 255u), f32(c & 255u)) / 255.0, vec3f(2.2)); let r = random_of(u32(seed * 65535.0), 3u);
  let kind = u32(of_); let p = local + r * 37.0; let soft = kind == 3u || kind == 7u; let metal = kind == 5u;
  let size_ = array<f32, 8>(0.42, 0.9, 0.25, 0.5, 0.2, 0.3, 0.8, 0.3)[min(kind, 7u)]; let rough_ = array<f32, 8>(0.30, 0.22, 0.10, 0.06, 0.12, 0.02, 0.35, 0.05)[min(kind, 7u)];
  let face = grain(p * select(vec3f(1.0), vec3f(1.0, 1.0, 0.12), kind == 2u), size_, 0.62, step, 7); let bend = face.slope * rough_;
  var s = plain(base * (1.0 + 0.7 * rough_ * face.high) * (0.94 + 0.12 * r.x), normalize(normal - (bend - normal * dot(bend, normal)))); s.rough = select(select(0.88, 0.95, soft), 0.42, metal); return s;
}
