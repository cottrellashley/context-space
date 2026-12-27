// The shape of one crater, at r times its own radius from the middle: the height in kilometres, and how far it takes the place of the ground
// that was there. Depth and height after Pike 1977. A small one is a plain bowl, a wide one has a flat floor, and the widest have rings.
const MOON = 1737.4;
// The edge is never a true round.
fn edge(a: f32, seed: f32, much: f32) -> f32 { return 1.0 + much * (0.5 * sin(a * 2.0 + seed * 1.7) + 0.4 * sin(a * 3.0 + seed * 2.9) + 0.35 * sin(a * 5.0 + seed * 4.1) + 0.25 * sin(a * 8.0 + seed * 0.7) + 0.18 * sin(a * 13.0 + seed * 3.3)); }
fn crater(r: f32, a: f32, D: f32, seed: f32, basin: bool, inner: f32) -> vec2f {
  let bowl = smoothstep(12.0, 9.0, D); let deep = mix(min(1.044 * pow(D, 0.301), 5.6), 0.196 * pow(D, 1.01), bowl); let high = mix(min(0.236 * pow(D, 0.399), 2.4), 0.036 * pow(D, 1.014), bowl); let flat_ = mix(clamp(0.187 * pow(D, 0.249), 0.25, 0.80), 0.02, bowl);
  if (r < 1.0) {
    let s = smoothstep(flat_, 1.0, r); var h = -(deep - high) + deep * pow(s, mix(1.5, 1.2, bowl)) + 0.10 * (1.0 - bowl) * deep * sin(s * 12.0) * s * (1.0 - s);      // a wall that has slid down in steps
    if (D < 150.0) { let p = r / 0.16; h += 0.30 * deep * exp(-p * p) * smoothstep(20.0, 60.0, D); }                                               // a peak in the middle
    else { let ring = select(0.5, inner, inner > 0.0); let p = (r - ring * edge(a, seed + 9.0, 0.06)) / 0.055; h += 0.34 * deep * exp(-p * p) * (0.6 + 0.4 * sin(a * 7.0 + seed)); }      // or a ring of them
    return vec2f(h, mix(0.93, 1.0, smoothstep(1.0, 0.8, r)));
  }
  let rays = 0.75 + 0.25 * sin(a * 11.0 + seed * 5.0 + 3.0 * r); var h = high * pow(r, -3.0) * mix(1.0, rays, smoothstep(1.0, 1.4, r)); if (basin) { let p = (r - 1.45) / 0.07; h += 0.22 * high * exp(-p * p); }
  return vec2f(h, smoothstep(1.9, 1.0, r) * 0.93 * mix(1.0, rays, smoothstep(1.0, 1.5, r)));
}
