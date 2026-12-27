// What every part of the disc shares. Lengths in here are in au, the distance from the Earth to the Sun. An angle is a
// round, from 0 to 1. `u` is how far out something is, from 0 at 0.07 au to 1 at 110 au, in even steps of the logarithm.

const TAU: f32 = 6.283185307;
const NEAREST: f32 = -2.6592600;
const FARTHEST: f32 = 4.7004804;
const REACH: f32 = FARTHEST - NEAREST;

/// How opaque a column of dust of 1 is, looked at from above.
const HIDES: f32 = 3.0;
/// How far up the light is worked out, as a share of the distance from the star.
const HIGHEST: f32 = 0.34;
/// How much thin gas and dust rises off the face, against the bell.
const THIN: f32 = 0.0015;
/// Blue is taken away more than red.
const TAKES: vec3f = vec3f(0.66, 1.0, 1.67);

fn out_at(r: f32) -> f32 { return (log(max(r, 1e-6)) - NEAREST) / REACH; }
fn far_at(u: f32) -> f32 { return exp(NEAREST + REACH * u); }

/// Pictures round the disc repeat with the angle, and must not repeat with the distance.
fn inside(u: f32, cells: f32) -> f32 { return clamp(u, 0.5 / cells, 1.0 - 0.5 / cells); }

/// How thick the disc is where nothing stirs it, as a share of the distance.
fn thick_at(r: f32) -> f32 { return state.dust.z * pow(r, state.dust.w); }

/// The height at which a share of a bell lies above. For shares up to a half (Abramowitz and Stegun, 26.2.22).
fn height_of(share: f32) -> f32 {
  let t = sqrt(-2.0 * log(clamp(share, 1e-9, 0.5)));
  return t - (2.30753 + 0.27061 * t) / (1.0 + (0.99229 + 0.04481 * t) * t);
}

/// How much of a bell lies above a height, counted in its own width. Exact to seven places.
fn above(x: f32) -> f32 {
  let a = abs(x);
  let t = 1.0 / (1.0 + 0.2316419 * a);
  let tail = 0.39894228 * exp(-0.5 * a * a) * t
    * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return select(tail, 1.0 - tail, x < 0.0);
}

/// How dense a bell is on average between two heights. The whole bell holds 1. A bell that is thinner than the stretch
/// counts in full, so nothing is stepped over.
fn bell(z: f32, half: f32, wide: f32) -> f32 {
  let x = abs(z) / wide;
  let h = half / wide;
  if (h < 0.15) { return 0.39894228 / wide * exp(-0.5 * x * x) * (1.0 + h * h * (x * x - 1.0) / 6.0); }
  return (above(x - h) - above(x + h)) / (2.0 * half);
}
