// Eddies are carried round by the gas and pulled out into trailing streaks, faster near the Sun. Each lives for less than one
// turn and then gives way to another. Two sets take turns, so nothing is seen to begin or end. An octave of radius shares a clock.
// The answer depends on the date alone: the ages in S.rings are phases of the date.
const SETS = 6;                                              // three sets of eddies, and two that take turns in each
struct Eddy { turn: f32, seed: f32, w: f32 };
fn eddy(r: f32, phi: f32, k: i32, h: i32) -> Eddy {
  let g = h >> 1; let many = S.weight[k][g]; if (many <= 0.0) { return Eddy(0.0, 0.0, 0.0); }
  let c = S.rings[g * 12 + k]; let odd = (h & 1) == 1; let age = select(c.x, c.y, odd); let life = 0.62 * pow(2.0, 1.5 * (f32(k) - 4.0));   // years: 0.62 of a turn
  return Eddy(phi - select(0.0, S.turned.x, g == 2) - TAU * pow(r, -1.5) * (age + 0.35) * life, select(c.z, c.w, odd), (1.0 - abs(2.0 * age - 1.0)) * many);
}
fn eddyFor(r: f32, phi: f32, k: i32, pick: f32) -> Eddy {      // one of them, as often as it counts
  var left = pick; var e = eddy(r, phi, k, 0); for (var h = 1; h < SETS; h++) { if (left < e.w) { break; } left -= e.w; let n = eddy(r, phi, k, h); if (n.w > 0.0) { e = n; } } return e;
}
fn octave(r: f32) -> vec2f { let o = clamp(log2(r) + 4.0, 0.0, 10.99); return vec2f(floor(o), smoothstep(0.25, 0.75, fract(o))); }
