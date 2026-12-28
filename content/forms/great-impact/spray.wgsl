// Melted rock and spray, each bit as the way that it takes in a few minutes.

struct Told { at: vec3f, heat: f32, here: f32, loose: f32 }

fn bit_at(b: Between, i: u32) -> Told {
  var p = vec3f(0.0);
  for (var k = 0u; k < 4u; k++) {
    let q = (b.four[k] * BITS + i) * 2u;
    let v = vec3f(unpack2x16snorm(bits_list[q]), unpack2x16snorm(bits_list[q + 1u]).x) * 6.684613;
    p += b.much[k] * (exp(v) - exp(-v)) * 0.5;
  }
  let one = bits_list[(b.key * BITS + i) * 2u + 1u];
  let two = bits_list[((b.key + 1u) * BITS + i) * 2u + 1u];
  let m = mix(told_of(one), told_of(two), b.part);
  return Told(p + select(vec3f(0.0), state.off, f32(i) < state.smaller), kelvin(m.x), m.y, m.z);
}
fn told_of(v: u32) -> vec3f { return vec3f(f32((v >> 16u) & 127u) / 127.0, f32((v >> 23u) & 15u) / 15.0, f32(v >> 27u) / 31.0); }

fn path(bit: Bit, after: f32) -> Way {
  let i = bit.index % BITS;
  let hour = state.hour + after * HOURS;
  let t = bit_at(round_about(hour), i);
  let away = max(length(t.at), 1.0);
  // a loose bit stands for three, and the other two fly beside the first
  let beside = select(0.0, 1.0, bit.index >= BITS);
  let at = t.at + (bit.chance - 0.5) * 0.24 * pow(away, 0.6) * beside * t.loose;
  // spray glows when it is thrown out and is dark within the hour. Then the melted Earth and the Sun light it
  let fresh = exp(-max(hour - 1.1, 0.0) / 1.0);
  let melted = blackbody(outside(t.heat));
  let spray = blackbody(mix(900.0, 2300.0, fresh)) + 0.15 * shine() / (away * away) + 0.12 * lamp.light;
  let here = t.here * mix(smoothstep(2400.0, 2900.0, t.heat) * (1.0 - beside), 1.0, t.loose);
  // some strokes are bold, and most are fine
  let bold = 0.3 + 0.7 * pow(bit.chance.x, 3.0);
  // what still flies about after half a day is cold and dark, and thins out
  let thin = eased(15.1, 9.0, hour);
  return Way(at, here * here * bold * thin, mix(melted, spray, t.loose));
}

/// How many years long a stroke is. While time runs so fast that a bit goes farther in one picture, it is as long as that.
fn stay(bit: Bit) -> f32 {
  return max((0.14 + 0.16 * smoothstep(2.0, 7.0, state.hour)) / HOURS, now.shutter);
}
