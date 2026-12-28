// What was worked out beforehand, and how to find what lies between two moments. Lengths are in radii of the Earth, and time
// is in hours from the first moment that was kept. bake/pack.py says what the numbers in the lists stand for.

/// Rows of `middles` for each moment: the Earth, the eight bodies that the smaller world becomes, and what the Earth is like.
const ROWS = 10u;
/// Directions each way, and how many there are in all.
const EARTH = 64u;
const ARM = 28u;
const TILES = 64u * 64u + 8u * 28u * 28u;
/// Bits of rock whose ways are drawn.
const BITS = 6000u;
/// Hours in a year.
const HOURS = 8765.82;

/// Where an hour lies between the kept moments: the first of the two round it, how far it is to the next, and how much each of
/// the four round it counts, so that ways are smooth.
struct Between {
  key: u32,
  part: f32,
  four: vec4u,
  much: vec4f,
}

fn hour_of(key: u32) -> f32 { return middles_list[key * ROWS].w; }

fn round_about(hour: f32) -> Between {
  let count = arrayLength(&middles_list) / ROWS;
  var low = 0u;
  var high = count - 2u;
  while (low < high) {
    let mid = (low + high + 1u) >> 1u;
    if (hour_of(mid) <= hour) { low = mid; } else { high = mid - 1u; }
  }
  let k = low;
  let from_ = hour_of(k);
  let long = hour_of(k + 1u) - from_;
  let f = clamp((hour - from_) / long, 0.0, 1.0);
  let g = f * f;
  let four = vec4u(max(k, 1u) - 1u, k, k + 1u, min(k + 2u, count - 1u));
  // the slope at each of the two comes from the moments beside it
  let one = (g * f - 2.0 * g + f) * long;
  let two = (g * f - g) * long;
  let before = max(from_ - hour_of(four.x), 1e-6);
  let after = max(hour_of(four.w) - hour_of(k + 1u), 1e-6);
  var much = vec4f(0.0, 2.0 * g * f - 3.0 * g + 1.0, 3.0 * g - 2.0 * g * f, 0.0);
  if (k == 0u) { much += one / long * vec4f(0.0, -1.0, 1.0, 0.0); }
  else {
    let p = long / (before + long) / before;
    let q = before / (before + long) / long;
    much += one * vec4f(-p, p - q, q, 0.0);
  }
  if (k + 2u >= count) { much += two / long * vec4f(0.0, -1.0, 1.0, 0.0); }
  else {
    let p = after / (long + after) / long;
    let q = long / (long + after) / after;
    much += two * vec4f(0.0, -p, p - q, q);
  }
  return Between(k, f, four, much);
}

/// The middle of a body. The fourth number says whether it is drawn.
fn middle_of(b: Between, body: u32) -> vec4f {
  var p = vec3f(0.0);
  for (var i = 0u; i < 4u; i++) { p += b.much[i] * middles_list[b.four[i] * ROWS + body].xyz; }
  // before they touch, two of the bodies lie inside the Earth. They have not come up yet, and do not fly in with the others
  if (body > 0u && dot(state.off, state.off) > 0.0 && dot(p, p) < 4.0) { return vec4f(0.0); }
  let there = body == 0u || min(middles_list[b.key * ROWS + body].w, middles_list[(b.key + 1u) * ROWS + body].w) > 0.5;
  return vec4f(p + select(vec3f(0.0), state.off, body > 0u), select(0.0, 1.0, there));
}

/// How hot rock is, from what the lists say.
fn kelvin(warm: f32) -> f32 { return 250.0 * exp2(6.0 * warm); }

/// How hot it looks from outside. Rock that has not melted is dark. The face of melted rock cools as fast as it shines, so it
/// is never nearly as hot as what lies under it.
fn outside(heat: f32) -> f32 {
  let melted = 1150.0 + 1250.0 * (1.0 - exp(-max(heat - 2300.0, 0.0) / 3000.0)) + 300.0 * clamp((heat - 6000.0) / 10000.0, 0.0, 1.0);
  return mix(700.0, melted, smoothstep(2300.0, 2700.0, heat));
}

/// In the last hours that are shown both worlds draw themselves round and their faces cool to one heat, 0 to 1. What tells of
/// the young Earth and of the young Moon goes on from there.
fn settled() -> f32 { return eased(11.5, 15.1, state.hour); }
/// How hot rock vapour looks from outside.
const VAPOUR = 2150.0;

/// The light that the melted Earth sends out, on average over its face.
fn shine() -> vec3f {
  let b = round_about(state.hour);
  let e = mix(middles_list[b.key * ROWS + 9u], middles_list[(b.key + 1u) * ROWS + 9u], b.part);
  return e.x * blackbody(outside(kelvin(e.y)));
}
