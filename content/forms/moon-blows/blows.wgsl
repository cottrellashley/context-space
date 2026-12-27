// The list of blows, the oldest first, and what lava came up among them.

const BLOWS = 16437u;
/// The radius of the Moon in kilometres.
const KM = 1737.4;

struct Blow {
  /// The way to its middle.
  toward: vec3f,
  /// How wide the hole became, in kilometres.
  wide: f32,
  /// A number of its own, from 0 to 255.
  own: f32,
  /// 0 for a crater, 1 for a great basin, 2 for a plain of lava.
  kind: u32,
  /// How wide its inner ring is against the rim. 0 if it has none.
  ring: f32,
  /// How many million years have gone by since. Less than 0 for one that is still to come.
  ago: f32,
}

fn blow_of(i: u32) -> Blow {
  let b = blows(i);
  let z = unpack2x16snorm(b.y).x;
  let bits = b.y >> 16u;
  return Blow(normalize(vec3f(unpack2x16snorm(b.x), z)), bitcast<f32>(b.z), f32(bits & 255u), (bits >> 8u) & 3u,
    f32(bits >> 10u) / 63.0, ago_of(i));
}
fn ago_of(i: u32) -> f32 { return bitcast<f32>(blows(i).w) - state.age; }

/// How far the edge lies from the middle, against a true round. `much` is how uneven it is.
fn edge(a: f32, own: f32, much: f32) -> f32 {
  return 1.0 + much * (0.5 * sin(a * 2.0 + own * 1.7) + 0.4 * sin(a * 3.0 + own * 2.9) + 0.35 * sin(a * 5.0 + own * 4.1)
    + 0.25 * sin(a * 8.0 + own * 0.7) + 0.18 * sin(a * 13.0 + own * 3.3));
}

/// How new the ground still looks that is so many million years old, 1 to 0. A blow lights up for a moment when millions of
/// years go by in a second, so that none is missed. When time stands still, there is nothing left of that.
fn molten(ago: f32) -> f32 {
  let rush = abs(now.pace) * 1e-6;
  if (ago < 0.0 || rush <= 0.0) { return 0.0; }
  return exp(-ago / (0.30 * rush));
}
/// The colour of rock that cools down. It is far brighter than all else here, and an eye that takes it in sees it like this.
fn embers(glow: f32) -> vec3f {
  let hot = blackbody(mix(1250.0, 2100.0, glow));
  return hot / max(grey(hot), 1e-9);
}
