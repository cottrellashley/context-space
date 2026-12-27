// The page and the wash that every drawn thing in space shares.
const PAPER = vec3f(0.032, 0.038, 0.070);                                     // agreed with the drawn look of the Earth, as is LINE
const LINE = vec3f(1.0, 0.930, 0.780);
fn lifted(t: f32) -> f32 { return pow(t, 0.70); }                                 // a pen shows more in the dark than the eye would see
fn steps(t: f32, n: f32) -> f32 { let x = t * n; let e = clamp(fwidth(x), 0.02, 0.5); let f = fract(x); return (floor(x) + smoothstep(0.5 - e, 0.5 + e, f)) / n; }
// The colours of the wash, from the page up to the brightest light: one row for warm light and one for cool.
fn ramp(t: f32, warm: f32) -> vec3f {
  var w = array<vec3f, 6>(PAPER, vec3f(0.095, 0.055, 0.105), vec3f(0.300, 0.115, 0.105), vec3f(0.700, 0.320, 0.120), vec3f(0.965, 0.690, 0.340), vec3f(1.0, 0.965, 0.870));
  var c = array<vec3f, 6>(PAPER, vec3f(0.040, 0.070, 0.125), vec3f(0.085, 0.165, 0.235), vec3f(0.250, 0.400, 0.460), vec3f(0.680, 0.780, 0.770), vec3f(1.0, 0.965, 0.870));
  let x = clamp(t, 0.0, 0.9999) * 5.0; let i = u32(floor(x)); let f = fract(x); return mix(mix(c[i], c[i + 1u], f), mix(w[i], w[i + 1u], f), warm);
}
