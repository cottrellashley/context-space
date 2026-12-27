// Looks through the disc from the camera and adds up the light that its dust sends this way.
@group(1) @binding(0) var vol: texture_3d<f32>;
@group(1) @binding(1) var lit: texture_3d<f32>;
@group(1) @binding(2) var noise: texture_3d<f32>;
@group(1) @binding(3) var map: texture_2d<f32>;

struct Out { @location(0) col: vec4f, @location(1) dep: vec4f };

fn ext() -> vec3f { return mix(vec3f(1.0), vec3f(0.62, 1.0, 1.75), S.shape.w); }     // dust takes more blue than red
fn albedo(r: f32) -> vec3f { return mix(vec3f(0.92, 0.57, 0.31), vec3f(0.92, 0.80, 0.70), smoothstep(S.edge.w * 0.7, S.edge.w * 2.2, r)); }   // bare rock inside the snow line, ice outside
fn along(r: f32) -> f32 { return (log(max(r, 1e-4)) - S.volume.x) / (S.volume.y - S.volume.x); }
fn lightAt(u: f32, a: f32, zr: f32) -> vec4f { return textureSampleLevel(lit, pol3, vec3f(u, a, pow(sat(zr / S.volume.z), 0.66667)), 0.0); }
fn even(R2: f32) -> f32 { return pow(R2 + 0.02, S.look.y); }

// Fine streaks below what the volume can hold. They ride on the same eddies, one octave picked at a time.
fn fine(p: vec3f, r: f32, phi: f32, h: f32, pick: f32, w: f32) -> vec2f {
  let o = octave(r); let k = i32(o.x) + select(0, 1, pick < o.y); let e0 = eddy(r, phi, k, 0); var e = e0; if (fract(pick * 7.13) > e0.w) { e = eddy(r, phi, k, 1); }
  let qa = vec3f(log(r) * 11.0 + e.seed, e.turn / TAU * 15.0, p.z / h * 0.5 + e.seed); let qb = vec3f(log(r) * 41.0 + e.seed, e.turn / TAU * 43.0, p.z / h * 1.6 + e.seed);
  let fa = vec4f(1.0, 0.8, 0.6, 0.4) * smoothstep(vec4f(0.024, 0.012, 0.006, 0.003), vec4f(0.010, 0.005, 0.0025, 0.0012), vec4f(w)); let fb = vec4f(0.7, 0.6, 0.5, 0.4) * smoothstep(vec4f(0.006, 0.003, 0.0015, 0.0008), vec4f(0.0025, 0.0012, 0.0006, 0.0003), vec4f(w));
  if (fa.x <= 0.0) { return vec2f(0.0); }
  var n = dot(textureSampleLevel(noise, rep, qa, 0.0), fa); var m = dot(textureSampleLevel(noise, rep, qa - vec3f(0.055, 0.0, 0.035 * sign(p.z)), 0.0), fa);
  if (fb.x > 0.0) { let c = textureSampleLevel(noise, rep, qb, 0.0); n += dot(c, fb); m += dot(textureSampleLevel(noise, rep, qb - vec3f(0.06, 0.0, 0.04 * sign(p.z)), 0.0), fb); }
  return vec2f(n, m);
}
// Pebbles have sunk to a thin sheet in the middle, drawn out into ringlets by the turning of the disc.
fn ringlets(r: f32, phi: f32, fr: f32) -> f32 {
  let o = octave(r); var s = 0.0; var ww = 0.0; let l = log(r); let w = fr / r;
  for (var j = 0; j < 2; j++) { let wj = select(1.0 - o.y, o.y, j == 1); if (wj <= 0.0) { continue; }
    for (var h = 0; h < 2; h++) { let e = eddy(r, phi, i32(o.x) + j, h); let k = wj * e.w; if (k <= 0.0) { continue; }
      let a = textureSampleLevel(noise, rep, vec3f(l * 5.0 + e.seed, e.turn / TAU * 1.0, e.seed * 5.1), 0.0);
      let b = textureSampleLevel(noise, rep, vec3f(l * 17.0 + a.x * 0.10, e.turn / TAU * 2.0 + e.seed, e.seed * 9.3), 0.0);
      let c = textureSampleLevel(noise, rep, vec3f(l * 61.0 + b.x * 0.12, e.turn / TAU * 5.0 + e.seed, e.seed * 2.7), 0.0);
      s += k * (0.7 * a.x * smoothstep(0.06, 0.02, w) + 0.6 * a.y * smoothstep(0.03, 0.01, w) + 0.75 * b.x * smoothstep(0.018, 0.005, w) + 0.6 * b.y * smoothstep(0.009, 0.0025, w) + 0.6 * c.x * smoothstep(0.005, 0.0013, w) + 0.5 * c.y * smoothstep(0.0025, 0.0007, w)); ww += k * k; } }
  return s / sqrt(max(ww, 1e-4));
}
fn cover(ro: vec3f, rd: vec3f) -> vec2f {    // where the ray is inside the outer ball
  let b = dot(ro, rd); let R = exp(S.volume.y) * 0.98; let d = b * b - dot(ro, ro) + R * R; if (d <= 0.0) { return vec2f(1.0, 0.0); }
  let s = sqrt(d); return vec2f(max(-b - s, 0.0), -b + s);
}
@fragment fn fs(in: Full) -> Out {
  let ro = S.eye.xyz; let rd = rayDir(in.uv, abs(vec2f(dpdx(in.uv.x), dpdy(in.uv.y)))); let span = cover(ro, rd); let E = ext();
  var L = vec3f(0.0); var T = vec3f(1.0); var dsum = 0.0; var wsum = 0.0;
  if (span.x >= span.y) { return Out(vec4f(0.0, 0.0, 0.0, 1.0), vec4f(1e4, 1.0, 1.0, 1.0)); }
  let j = dither(in.pos.xy, S.jitter.z); let sunR = S.sun.w;
  let b = dot(ro, rd); let sd = b * b - dot(ro, ro) + sunR * sunR; let sunHit = select(1e9, -b - sqrt(max(sd, 0.0)), sd > 0.0 && b < 0.0);     // the Sun is solid
  let end = min(span.y, sunHit); let px = S.up.w * 2.0 * S.size.w;          // the width of a pixel at distance one
  var sheet = -ro.z / rd.z; if (sheet <= span.x || sheet >= end) { sheet = 1e9; }
  var t = span.x; var seed = j;
  for (var k = 0; k < 200; k++) {
    if (t >= end || max(T.x, T.y) < 0.004) { break; }
    var p = ro + rd * t; let r0 = max(length(p.xy), 0.02); let H0 = S.disc.z * pow(r0, S.disc.w) * r0;
    // stride: short in the dust, long above it, and never finer than the picture can show
    let above = abs(p.z) - 4.6 * H0; var dt = max(max(S.tone.w * H0, 0.8 * above / max(abs(rd.z), 0.15)), t * px * 1.5);
    dt = min(dt, max(0.24 * r0 + 0.45 * max(above, 0.0), 0.004)); dt = min(dt, end - t);
    let cross = t < sheet && t + dt >= sheet; if (cross) { dt = max(sheet - t, 1e-6); }
    seed = fract(seed + 0.61803399); p = ro + rd * (t + dt * seed);
    let r = length(p.xy); let u = along(r); let a = atan2(p.y, p.x) / TAU; let zr = abs(p.z) / max(r, 1e-4); let zh = zr / (S.disc.z * pow(max(r, 1e-3), S.disc.w));
    if (u > 0.0 && u < 1.0 && zh < TOP) {
      let v = textureSampleLevel(vol, pol3, vec3f(u, a, zh / TOP), 0.0);
      let rho = exp2(v.x);
      if (rho * dt > 2e-5) {
        let l = lightAt(u, a, zr); let R = length(p);
        let g = fine(p, r, a * TAU, v.y * r, fract(seed * 3.77 + j), max(t * px * 1.4, dt * 0.05) / r); let d = rho * exp(2.2 * g.x - 0.35); let shade = exp(-S.tone.z * (g.y - 0.6 * g.x));
        let c = dot(rd, p / R); let col = S.sun.rgb / (R * R); let alb = albedo(r);
        // the Sun, through what dust lies on the way, and bounced a few times
        var s = vec3f(0.0); var am = 1.0; var e = 1.0; var gg = 1.0;
        for (var o = 0; o < 3; o++) { s += am * exp(-l.x * E * e) * (0.72 * hg(c, 0.62 * gg) + 0.28 * hg(c, -0.22 * gg)); am *= S.edge2.x; e *= 0.25; gg *= 0.45; }
        var src = col * (s * shade + exp(-l.y * E * 0.5) * S.edge2.y) * alb;
        // the hot neighbour, from its own side of the disc
        let mu = S.ext.z * sign(p.z + 1e-6); let hot = select(0.0, 1.0, mu > 0.0);
        src += S.extCol.rgb * alb * (hot * exp(-l.y / max(abs(mu), 0.15) * E) * hg(dot(rd, S.ext.xyz), 0.5) * 1.6 + exp(-l.y * E * 0.3) * S.edge2.z);
        src += blackbody(clamp(290.0 * pow(r, -0.5), 10.0, 1500.0)) * 14700.0 * 0.6;                                // its own heat, seen only close to the Sun
        for (var i = 0; i < 2; i++) { let pl = S.planets[i]; if (pl.glow > 0.0) { let q = p - pl.pos; let d2 = dot(q, q); src += vec3f(1.0, 0.42, 0.16) * pl.glow / (d2 + 1e-4) * exp(-d2 / (0.005 * pl.r * pl.r)) * 0.08; } }
        src *= even(R * R); let tr = exp(-d * E * dt); let add = T * src * (1.0 - tr);
        L += add; let w = add.g + 1e-6; dsum += w * (t + dt * 0.5); wsum += w; T *= tr;
      }
    }
    t += dt;
    if (cross) {
      let q = ro + rd * sheet; let r1 = length(q.xy); let u1 = along(r1); let a1 = atan2(q.y, q.x) / TAU;
      if (u1 > 0.0 && u1 < 1.0) {
        let m = textureSampleLevel(map, pol, vec2f(a1, u1), 0.0); let foot = sheet * px * (abs(dot(rd.xy, q.xy)) / r1 / max(abs(rd.z), 0.02) + 0.5);
        let tau = m.y * exp(S.shape.z * ringlets(r1, a1 * TAU, foot) - 0.3 * S.shape.z) / max(abs(rd.z), 0.08) * 2.0;
        if (tau > 1e-4) {
          let l = lightAt(u1, a1, 0.004); let col = S.sun.rgb / (r1 * r1); let alb = albedo(r1) * vec3f(0.80, 0.62, 0.48); let c = dot(rd, q / r1);
          var src = col * alb * (exp(-l.x * E * 0.16) * (0.030 + 0.10 * hg(c, 0.35)) + 0.012 * exp(-l.y * E * 0.4)) + S.extCol.rgb * alb * exp(-l.y * E * 0.6) * 0.10;
          src *= even(r1 * r1); let tr = exp(-tau * E); let add = T * src * (1.0 - tr); L += add; let w = add.g + 1e-6; dsum += w * sheet; wsum += w; T *= tr;
        }
      }
      sheet = 1e9;
    }
  }
  return Out(vec4f(L, dot(T, vec3f(0.3333))), vec4f(select(1e4, dsum / wsum, wsum > 1e-9), T));
}
