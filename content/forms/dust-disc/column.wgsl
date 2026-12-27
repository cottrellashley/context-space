
// The disc from above: how much fine dust and how many pebbles stand over each spot, how thick the disc is there, and
// how much gas there is against a disc without planets, as a power of ten.

const ACROSS: vec2f = vec2f(768.0, 384.0);
/// The pictures of the marks go from 0.28 to 4.6 times the distance of the planet.
const MARK_FROM: f32 = -1.2729657;
const MARK_LONG: f32 = 2.7990218;

/// The mark of one planet, for its gas and for its pebbles, as powers of ten.
fn mark(planet: vec4f, r: f32, round_: f32) -> vec2f {
  let x = (log(r / planet.x) - MARK_FROM) / MARK_LONG;
  if (x <= 0.0 || x >= 1.0 || planet.w <= 0.0) { return vec2f(0.0); }
  let stage = clamp(planet.w, 0.0, 3.0);
  let low = min(u32(stage), 2u);
  let share = stage - f32(low);
  // while the planet goes a good part of the way round in one picture, its mark is spread along the way it goes
  let all = smoothstep(0.15, 0.5, planet.z);
  let looks = select(select(1.0, 8.0, planet.z > 0.003), 0.0, all >= 1.0);
  var a = vec2f(0.0);
  var b = vec2f(0.0);
  for (var i = 0.0; i < looks; i += 1.0) {
    let at = vec2f(round_ - planet.y - ((i + 0.5) / looks - 0.5) * planet.z, inside(x, 456.0));
    if (low > 0u) { a += wakes(at, low - 1u).xy; }
    b += wakes(at, low).xy;
  }
  a /= max(looks, 1.0);
  b /= max(looks, 1.0);
  if (all > 0.0) {
    let g = clamp(x * 456.0 - 0.5, 0.0, 454.999);
    let j = u32(g);
    if (low > 0u) {
      let o = (low - 1u) * 456u + j;
      a = mix(a, mix(means(o), means(o + 1u), g - f32(j)), all);
    }
    let o = low * 456u + j;
    b = mix(b, mix(means(o), means(o + 1u), g - f32(j)), all);
  }
  return mix(a, b, share) * smoothstep(0.0, 0.12, x) * smoothstep(1.0, 0.85, x);
}

/// Eddies: nobody knows where one was, so they go by the beat. The gas carries them round and pulls them out, faster near
/// the star. Each lasts about half a round and gives way to another, before it is wound up. Where a round is over in less than eight beats, they
/// are slowed until they can be followed. The small ones are left to the strokes.
fn eddies(r: f32, round_: f32) -> vec2f {
  let period = pow(r, 1.5) * YEAR / now.stands;
  let zone = log2(period);
  let near = floor(zone);
  let next = smoothstep(0.25, 0.75, zone - near);
  var sum = vec2f(0.0);
  var strength = 0.0;
  for (var j = 0.0; j < 2.0; j += 1.0) {
    let part = mix(1.0 - next, next, j);
    if (part <= 0.0) { continue; }
    let lasts = 0.5 * exp2(near + j);
    let every = clamp(lasts, 8.0, 4096.0);
    let turn = min(lasts, every) / (period * every);
    let f = flowing(every);
    for (var k = 0; k < 2; k++) {
      let much = part * select(1.0 - f.mix, f.mix, k == 1);
      if (much <= 0.0) { continue; }
      let beats = select(f.first, f.second, k == 1) + 0.85 * every;
      let seed = select(f.first_seed, f.second_seed, k == 1) + 13.7 * (near + j);
      let at = vec3f(log(r) * 5.0 + seed, (round_ - turn * beats) * 4.0, seed * 0.37);
      let large = bumps(at, vec3i(1048576, 4, 1048576)).w;
      let small = bumps(vec3f(at.x * 1.8, at.y * 2.0, at.z + 40.0), vec3i(1048576, 8, 1048576)).w;
      sum += much * vec2f(large, small);
      strength += much * much;
    }
  }
  return sum / sqrt(max(strength, 1e-4));
}

fn fill(at: vec3u) -> vec4f {
  let uv = (vec2f(at.xy) + 0.5) / ACROSS;
  let r = far_at(uv.y);
  let w = mark(state.first, r, uv.x) + mark(state.second, r, uv.x) + mark(state.third, r, uv.x)
    + mark(state.fourth, r, uv.x);
  let begins = smoothstep(state.edge.x * (1.0 - state.edge.z), state.edge.x * (1.0 + state.edge.z), r);
  let there = begins * exp(-pow(r / state.edge.y, 2.2)) / r;
  let e = eddies(r, uv.x);
  // fine dust goes with the gas, and thins where pebbles have swept it up. Pebbles gather in rings
  let fine = state.dust.x * there * pow(max(r, 0.5) / 5.4, 0.45)
    * pow(10.0, clamp(w.x * 1.15 + 0.25 * min(w.y, 0.0), -3.0, 1.2)) * exp(1.2 * e.x + 1.4 * e.y);
  let pebbles = state.dust.y * there * pow(10.0, clamp(w.y, -3.0, 1.6));
  let swell = clamp(1.0 + 1.6 * e.x + 0.4 * e.y, 0.4, 2.0);
  return vec4f(fine * HIDES, pebbles, thick_at(r) * swell * pow(10.0, clamp(w.x, -1.0, 1.0) * 0.08), w.x);
}
