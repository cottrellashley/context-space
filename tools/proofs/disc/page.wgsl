// The page under the strokes: dark paper, with the light laid on it as a wash in a few tones, and the star.
@group(1) @binding(0) var seen_light: texture_2d<f32>;
@group(1) @binding(1) var seen_depth: texture_2d<f32>;
@group(1) @binding(2) var<storage, read> lamps: array<Lit, 5>;
struct Lit { at: vec3f, radius: f32, light: vec3f, through: f32 }
struct Full {
  @builtin(position) at: vec4f,
  @location(0) uv: vec2f,
}
@vertex fn vs(@builtin(vertex_index) i: u32) -> Full {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y));
}
const PAPER: vec3f = vec3f(0.032, 0.038, 0.070);
fn steps(t: f32, n: f32) -> f32 {
  let x = t * n;
  let e = clamp(fwidth(x), 0.02, 0.5);
  return (floor(x) + smoothstep(0.5 - e, 0.5 + e, fract(x))) / n;
}
fn ramp(t: f32, warm: f32) -> vec3f {
  var w = array<vec3f, 6>(PAPER, vec3f(0.095, 0.055, 0.105), vec3f(0.300, 0.115, 0.105), vec3f(0.700, 0.320, 0.120), vec3f(0.965, 0.690, 0.340), vec3f(1.0, 0.965, 0.870));
  var c = array<vec3f, 6>(PAPER, vec3f(0.040, 0.070, 0.125), vec3f(0.085, 0.165, 0.235), vec3f(0.250, 0.400, 0.460), vec3f(0.680, 0.780, 0.770), vec3f(1.0, 0.965, 0.870));
  let x = clamp(t, 0.0, 0.9999) * 5.0;
  let i = u32(x);
  return mix(mix(c[i], c[i + 1u], fract(x)), mix(w[i], w[i + 1u], fract(x)), warm);
}
@fragment fn fs(in: Full) -> @location(0) vec4f {
  begin();
  let s = toned(textureSampleLevel(seen_light, stops, in.uv, 0.0).rgb);
  let t = grey(s);
  let tl = lifted(t);
  let tone = max(mix(tl, steps(tl, 9.0), 0.6) * 0.8, smoothstep(0.55, 0.95, t) * t);
  let warm = smoothstep(0.46, 0.68, s.r / max(s.r + s.b, 0.01));
  var o = ramp(tone, warm);
  // the star: a white disc, and rays ruled as an engraver would
  let u = raw[10].w;
  let p = on_page(lamp.at);
  let w = p.z;
  if (w > 0.0) {
    let at = p.xy / w;
    let d = (in.uv - (at * vec2f(0.5, -0.5) + 0.5)) * vec2f(raw[8].w, raw[9].w) / u;
    let far = length(d);
    let R = max(lamp.radius / (w * length(raw[9].xyz)) * 450.0, 3.6);
    let seen = smoothstep(0.0, 0.5, lamps[0].through);
    var ink = 0.0;
    for (var j = 0; j < 2; j++) {
      let n = select(36.0, 96.0, j == 1);
      let a = (atan2(d.y, d.x) / 6.2831853 + 0.5) * n;
      let h = random_of(u32(a) % u32(n), u32(j)).x;
      let start = R * (1.7 + 0.9 * h * f32(j));
      let k = (far - start) / (R * select(3.0 + 9.0 * h * h, 1.5 + 3.0 * h, j == 1));
      if (k >= 0.0 && k < 1.0) {
        let half = (1.0 - k) * select(0.75, 0.45, j == 1) * min(1.0, k * 12.0);
        ink = max(ink, clamp(half * u + 0.5 - abs(fract(a) - 0.5) / n * 6.2831853 * far * u, 0.0, 1.0) * min(half * u * 2.0, 1.0));
      }
    }
    o += (vec3f(1.0, 0.55, 0.22) * 0.55 * exp(-far / (R * 3.0)) + vec3f(0.5, 0.18, 0.10) * 0.35 * exp(-far / (R * 11.0))) * seen;
    o = mix(o, vec3f(1.0, 0.95, 0.84), max(ink * 0.85, clamp((R - far) * u + 0.5, 0.0, 1.0)) * seen);
  }
  // a spark: a small bright dot with a few fine rings of light round it
  for (var i = 1; i < 5; i++) {
    let l = lamps[i];
    let q = on_page(l.at);
    if (q.z <= 0.0 || grey(l.light) <= 0.0) { continue; }
    let far = length((q.xy / q.z * vec2f(0.5, -0.5) + 0.5 - in.uv) * vec2f(raw[8].w, raw[9].w)) / u;
    let R = max(l.radius / (q.z * length(raw[9].xyz)) * 450.0, 2.6);
    if (far > R * 9.0) { continue; }
    var ink = clamp((R - far) * u + 0.5, 0.0, 1.0);
    for (var j = 1.0; j < 4.0; j += 1.0) {
      ink = max(ink, clamp((0.75 - 0.15 * j) * u * 0.5 + 0.5 - abs(far - R * (1.2 + 1.5 * j)) * u, 0.0, 1.0) * (0.62 - 0.17 * j));
    }
    o = mix(o, mix(vec3f(1.0, 0.62, 0.30), vec3f(1.0, 0.93, 0.80), smoothstep(1.2, 0.0, far / R)), ink * smoothstep(0.02, 0.6, l.through));
  }
  return vec4f(o, 1.0);
}
