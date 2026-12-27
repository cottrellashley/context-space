// Looks through the disc from the camera and adds up the light that its dust sends this way.
@group(1) @binding(0) var vol: texture_3d<f32>;
@group(1) @binding(1) var lit: texture_3d<f32>;
@group(1) @binding(2) var noise: texture_3d<f32>;
@group(1) @binding(3) var map: texture_2d<f32>;

struct Out { @location(0) col: vec4f, @location(1) dep: vec4f };

const EXT = vec3f(0.78, 1.0, 1.34);          // dust takes more blue than red, so light that comes through is redder

fn grid(p: vec3f) -> vec4f {                 // ln r, angle, z/r, r
  let r = length(p.xy); return vec4f((log(max(r, 1e-4)) - S.volume.x) / (S.volume.y - S.volume.x), atan2(p.y, p.x) / TAU, abs(p.z) / max(r, 1e-4) / S.volume.z, r);
}
// Fine streaks below what the grid can hold. They ride on the same eddies, one octave picked at a time.
fn fine(p: vec3f, r: f32, phi: f32, h: f32, pick: f32, w: f32) -> f32 {
  let o = clamp(log2(r) + 4.0, 0.0, 10.99); let f = smoothstep(0.25, 0.75, fract(o));
  let k = i32(floor(o)) + select(0, 1, pick < f); let c = S.rings[k];
  let u = fract(pick * 7.13); let wa = 1.0 - abs(2.0 * c.x - 1.0); let second = u > wa; let age = select(c.x, c.y, second); let seed = select(c.z, c.w, second);
  let life = 0.62 * pow(2.0, 1.5 * (f32(k) - 4.0));
  let turn = phi - TAU * pow(r, -1.5) * (age + 0.35) * life;
  let q = vec3f(log(r) * 7.0 + seed, turn / TAU * 22.0, p.z / h * 0.42 + seed);
  let a = textureSampleLevel(noise, rep, q, 0.0);
  return (a.x + 0.6 * a.y) * smoothstep(0.35, 0.05, w) + (a.z * 0.7 + 0.5 * a.w) * smoothstep(0.09, 0.012, w);
}
fn cover(ro: vec3f, rd: vec3f) -> vec2f {    // where the ray is inside the outer ball
  let b = dot(ro, rd); let R = exp(S.volume.y) * 0.98; let d = b * b - dot(ro, ro) + R * R; if (d <= 0.0) { return vec2f(1.0, 0.0); }
  let s = sqrt(d); return vec2f(max(-b - s, 0.0), -b + s);
}
@fragment fn fs(in: Full) -> Out {
  let ro = S.eye.xyz; let rd = rayDir(in.uv); let span = cover(ro, rd);
  var L = vec3f(0.0); var T = vec3f(1.0); var dsum = 0.0; var wsum = 0.0;
  if (span.x >= span.y) { return Out(vec4f(0.0, 0.0, 0.0, 1.0), vec4f(1e4, 1.0, 1.0, 1.0)); }
  let j = dither(in.pos.xy, S.jitter.z); let sunR = S.sun.w;
  // the Sun is solid
  let b = dot(ro, rd); let sd = b * b - dot(ro, ro) + sunR * sunR; let sunHit = select(1e9, -b - sqrt(max(sd, 0.0)), sd > 0.0 && b < 0.0);
  let end = min(span.y, sunHit);
  var t = span.x; var k = 0;
  let px = S.up.w * 2.0 * S.size.w;          // the width of a pixel at distance one
  var seed = j;
  for (; k < 220; k++) {
    if (t >= end || max(T.x, T.y) < 0.004) { break; }
    var p = ro + rd * t; let r0 = length(p.xy); let H0 = S.disc.z * pow(max(r0, 0.02), S.disc.w) * max(r0, 0.02);
    // stride: short in the dust, long above it, and never finer than the picture can show
    let above = abs(p.z) - 4.2 * H0; var dt = max(max(0.30 * H0, 0.62 * above / max(abs(rd.z), 0.12) * 0.5), t * px * 1.2);
    dt = min(dt, max(0.22 * r0, 0.004)); dt = min(dt, end - t);
    seed = fract(seed + 0.61803399); p = ro + rd * (t + dt * seed);
    let g = grid(p);
    if (g.x > 0.0 && g.x < 1.0 && g.z < 1.0) {
      let uvw = vec3f(g.x, g.y, g.z); let v = textureSampleLevel(vol, lin, vec3f(g.x, fract(g.y), g.z), 0.0);
      if (v.x > 1e-5) {
        let l = textureSampleLevel(lit, lin, vec3f(g.x, fract(g.y), g.z), 0.0);
        let r = g.w; let H = v.z * r; let R = length(p);
        let n = fine(p, r, g.y * TAU, v.z, fract(seed * 3.77 + j), max(t * px * 2.0, dt * 0.35) / H * 0.12);
        let d = v.x * exp(1.9 * n - 0.3);
        // the Sun, through what dust lies on the way, and bounced a few times
        let c = dot(rd, p / R); let col = S.sun.rgb / (R * R);
        let ice = smoothstep(S.edge.w * 0.75, S.edge.w * 1.35, r);
        let alb = mix(vec3f(0.80, 0.64, 0.49), vec3f(0.86, 0.85, 0.86), ice);
        var s = vec3f(0.0); var a = 1.0; var e = 1.0; var gg = 1.0;
        for (var o = 0; o < 3; o++) {
          s += a * exp(-l.x * EXT * e) * (0.72 * hg(c, 0.62 * gg) + 0.28 * hg(c, -0.22 * gg)); a *= 0.52; e *= 0.28; gg *= 0.45;
        }
        // light let into the thick of it from the bright surface above
        let soak = exp(-l.y * EXT * 0.42) * 0.010 * (1.0 + 3.0 * exp(-l.x * 0.5));
        var src = col * (s + soak) * alb;
        // the hot neighbour
        let side = sign(p.z + 1e-6); let mu = S.ext.z * side; let up = l.y / max(abs(mu), 0.15);
        let through = select(up * 0.0 + 60.0, up, mu > 0.0);
        src += S.extCol.rgb * alb * (exp(-through * EXT) * hg(dot(rd, S.ext.xyz), 0.5) * 1.6 + exp(-l.y * EXT * 0.3) * 0.05);
        // its own heat, which can be seen only close to the Sun
        src += blackbody(clamp(290.0 * pow(r, -0.5), 10.0, 1500.0)) * 14700.0 * 0.6;
        // planets still hot from forming light the gas round them
        for (var i = 0; i < 5; i++) { let pl = S.planets[i]; if (pl.glow > 0.0) { let q = p - pl.pos; let d2 = dot(q, q); src += vec3f(1.0, 0.42, 0.16) * pl.glow / (d2 + 1e-4) * exp(-d2 / (0.5 * pl.r * pl.r * 0.01)) * 0.08; } }
        src *= pow(R * R + 0.02, S.look.y);
        let ex = d * EXT; let tr = exp(-ex * dt);
        let add = T * src * (1.0 - tr); L += add; let w = add.g + 1e-6; dsum += w * (t + dt * 0.5); wsum += w; T *= tr;
      }
    }
    t += dt;
  }
  return Out(vec4f(L, dot(T, vec3f(0.3333))), vec4f(select(1e4, dsum / wsum, wsum > 1e-9), T));
}
