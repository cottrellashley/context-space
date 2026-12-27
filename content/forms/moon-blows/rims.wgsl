// The rims of the craters, each as a few strokes of the pen. Where a later blow has broken a rim, or lava has covered it, the
// stroke has a gap from that day on.

/// The places along a stroke at which it is known how high the rim stands and what broke it.
const PLACES = 9u;
const NEVER = 0xffffu;

/// How much of a rim is left at one of its places, and how high it stands there in metres.
fn left_at(place_: u32) -> vec2f {
  let p = places(place_);
  let who = p & 0xffffu;
  let whole = who == NEVER || ago_of(min(who, BLOWS - 1u)) < 0.0;
  return vec2f(select(0.0, 1.0, whole), f32(bitcast<i32>(p) >> 16u) * 0.5);
}

fn line(i: u32, along: f32) -> Thread {
  let none = Thread(GONE, 0.0, vec3f(0.0), 0.0);
  let r = rims(i);
  let b = blow_of(r.x & 0xffffu);
  if (b.ago < 0.0) { return none; }
  let which = r.y >> 24u;
  let radius = 0.5 * b.wide / KM * select(select(1.45, b.ring, which == 1u), 1.0, which == 0u);
  // what is only a few pixels wide is left to the ground
  let size = 0.5 * b.wide / KM / pixel_at(b.toward);
  let seen = eased(2.5, 6.0, size);
  if (seen <= 0.0 || dot(to_eye(b.toward), b.toward) < -0.35 - radius) { return none; }

  let a = 6.28318530718 * (f32((r.x >> 16u) & 255u) + along) / f32((r.x >> 24u) + 1u);
  let c = b.toward;
  let t = normalize(cross(select(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), abs(c.z) > 0.9), c));
  let out_ = t * cos(a) + cross(c, t) * sin(a);
  let uneven = select(edge(a, b.own, select(0.03, 0.02, b.wide > 250.0)), edge(a, b.own + 9.0, 0.06), which == 1u);
  let d = c * cos(radius * uneven) + out_ * sin(radius * uneven);

  let step_ = along * f32(PLACES - 1u);
  let low = min(u32(step_), PLACES - 2u);
  let first = r.y & 0xffffffu;
  let there = mix(left_at(first + low), left_at(first + low + 1u), step_ - f32(low));
  let front = eased(0.0, 0.12, dot(to_eye(d), d));

  // the wall that faces the Sun is the far one, and there the pen presses hardest
  let up = dot(d, lamp.toward);
  let day = eased(-0.03, 0.10, up);
  let sunny = max(-dot(out_, normalize(lamp.toward - d * up)), 0.0);
  let grazing = 1.0 - 0.6 * eased(0.2, 0.9, up);
  let hot = molten(b.ago);
  let wide = (0.30 + 1.7 * sunny * grazing * eased(3.0, 40.0, size)) * day * select(0.6, 1.0, which == 0u) + 2.0 * hot;
  let light = lamp.light * mix(vec3f(0.20, 0.215, 0.235), vec3f(0.62, 0.58, 0.50), sunny) + embers(hot) * hot;
  return Thread(d * (1.0 + there.y * state.relief / (KM * 1000.0) + 2.0 * pixel_at(d)), wide * seen * front * there.x, light, 1.0);
}
