// The page under the strokes: dark paper, with the light laid on it as a wash in a few tones.
@group(1) @binding(0) var a: texture_2d<f32>;
@group(1) @binding(1) var b: texture_2d<f32>;
@group(1) @binding(2) var c: texture_2d<f32>;
struct Lamp { col: vec4f, at: vec4f };
@group(1) @binding(3) var<storage, read> lamps: array<Lamp, 3>;
const PAPER = vec3f(0.030, 0.034, 0.055);
// First the light as the eye would take it, at a low resolution, for the pen to read: colour, and how light it is.
@fragment fn tone(in: Full) -> @location(0) vec4f {
  let v = mix(textureSampleLevel(a, lin, in.uv, 0.0).rgb, textureSampleLevel(b, lin, in.uv, 0.0).rgb, S.look.z); let o = clamp(agx(v), vec3f(0.0), vec3f(1.0)); return vec4f(o, lifted(dot(o, vec3f(0.2126, 0.7152, 0.0722))));
}
fn lifted(t: f32) -> f32 { return pow(t, 0.70); }                                 // a pen shows more in the dark than the eye would see
fn steps(t: f32, n: f32) -> f32 { let x = t * n; let e = clamp(fwidth(x), 0.02, 0.5); let f = fract(x); return (floor(x) + smoothstep(0.5 - e, 0.5 + e, f)) / n; }
// The colours of the wash, from the page up to the brightest light: one row for warm light and one for cool.
fn ramp(t: f32, warm: f32) -> vec3f {
  var w = array<vec3f, 6>(PAPER, vec3f(0.095, 0.055, 0.105), vec3f(0.300, 0.115, 0.105), vec3f(0.700, 0.320, 0.120), vec3f(0.965, 0.690, 0.340), vec3f(1.0, 0.965, 0.870));
  var c = array<vec3f, 6>(PAPER, vec3f(0.040, 0.070, 0.125), vec3f(0.085, 0.165, 0.235), vec3f(0.250, 0.400, 0.460), vec3f(0.680, 0.780, 0.770), vec3f(1.0, 0.965, 0.870));
  let x = clamp(t, 0.0, 0.9999) * 5.0; let i = u32(floor(x)); let f = fract(x); return mix(mix(c[i], c[i + 1u], f), mix(w[i], w[i + 1u], f), warm);
}
@fragment fn lay(in: Full) -> @location(0) vec4f {
  let v = mix(textureSampleLevel(a, lin, in.uv, 0.0).rgb, textureSampleLevel(b, lin, in.uv, 0.0).rgb, S.look.z); let o = clamp(agx(v), vec3f(0.0), vec3f(1.0)); let t = dot(o, vec3f(0.2126, 0.7152, 0.0722));
  let s = clamp(agx(textureSampleLevel(c, lin, in.uv, 0.0).rgb), vec3f(0.0), vec3f(1.0)); let ts = dot(s, vec3f(0.2126, 0.7152, 0.0722));      // the broad light, for shapes a brush could make
  let tl = lifted(ts); let broad = mix(tl, steps(tl, S.pen2.y), S.pen2.z); var tone = max(broad * S.pen2.w, smoothstep(0.55, 0.95, t) * t);
  let star = smoothstep(0.05, 0.16, t - ts) * (1.0 - smoothstep(0.35, 0.6, ts));
  tone *= mix(0.55, 1.0, room(in.uv));
  let warm = smoothstep(0.46, 0.68, s.r / max(s.r + s.b, 0.01));
  let fibre = (hash1(vec3u(vec2u(in.pos.xy), 3u)) - 0.5) * 0.010;
  var o2 = mix(ramp(tone, warm), mix(vec3f(0.80, 0.90, 1.0), vec3f(1.0, 0.86, 0.68), warm), star * 0.9);
  let u = S.size.y / 900.0;
  { // the Sun: a white disc, and rays ruled as an engraver would
    let l = lamps[0]; let p = S.viewProj * vec4f(l.at.xyz, 1.0);
    if (p.w > 0.0) {
      let d = (in.uv - (p.xy / p.w * vec2f(0.5, -0.5) + 0.5)) * S.size.xy / u; let far = length(d); let R = max(l.at.w / (p.w * S.up.w) * 450.0, 3.6);
      let seen = smoothstep(0.0, 0.5, l.col.g * PI * l.at.w * l.at.w / max(S.sun.g, 1e-9)); var ink = 0.0;
      for (var j = 0; j < 2; j++) { let n = select(36.0, 96.0, j == 1); let a = (atan2(d.y, d.x) / TAU + 0.5) * n; let h = hash1(vec3u(u32(a) % u32(n), u32(j), 9u)); let start = R * (1.7 + 0.9 * h * f32(j)); let k = (far - start) / (R * select(3.0 + 9.0 * h * h, 1.5 + 3.0 * h, j == 1));
        if (k >= 0.0 && k < 1.0) { let half = (1.0 - k) * select(0.75, 0.45, j == 1) * min(1.0, k * 12.0); ink = max(ink, clamp(half * u + 0.5 - abs(fract(a) - 0.5) / n * TAU * far * u, 0.0, 1.0) * min(half * u * 2.0, 1.0)); } }
      o2 += (vec3f(1.0, 0.55, 0.22) * 0.55 * exp(-far / (R * 3.0)) + vec3f(0.5, 0.18, 0.10) * 0.35 * exp(-far / (R * 11.0))) * seen;
      o2 = mix(o2, vec3f(1.0, 0.95, 0.84), max(ink * 0.85, clamp((R - far) * u + 0.5, 0.0, 1.0)) * seen);
    }
  }
  for (var i = 1; i < 3; i++) {      // a glowing planet: a small bright dot with a few fine rings of light round it
    let l = lamps[i]; let p = S.viewProj * vec4f(l.at.xyz, 1.0); if (l.at.w <= 0.0 || p.w <= 0.0) { continue; }
    let far = length((p.xy / p.w * vec2f(0.5, -0.5) + 0.5 - in.uv) * S.size.xy) / u; let R = max(l.at.w / (p.w * S.up.w) * 450.0, 2.6); if (far > R * 9.0) { continue; }
    let seen = smoothstep(0.02, 0.6, l.col.r / max(S.planets[i - 1].glow / (PI * l.at.w * l.at.w) * pow(S.planets[i - 1].r * S.planets[i - 1].r, S.look.y), 1e-9)); let k = far / R;
    var ink = clamp((R - far) * u + 0.5, 0.0, 1.0); for (var j = 1; j < 4; j++) { let f = f32(j); ink = max(ink, clamp((0.75 - 0.15 * f) * u * 0.5 + 0.5 - abs(far - R * (1.2 + 1.5 * f)) * u, 0.0, 1.0) * (0.62 - 0.17 * f)); }
    o2 = mix(o2, mix(vec3f(1.0, 0.62, 0.30), vec3f(1.0, 0.93, 0.80), smoothstep(1.2, 0.0, k)), ink * seen);
  }
  return vec4f(max(o2 + fibre, vec3f(0.0)), 1.0);
}
