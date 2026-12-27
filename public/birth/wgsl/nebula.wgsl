// The cloud the Sun was born in, seen from the Sun. Worked out once, a tile at a time, and kept as a cube.
// A hot star has blown a hollow in the cloud. Its light makes the gas glow, red from hydrogen and blue-green from oxygen
// where it is strongest, and eats into the walls, where the thickest knots shelter fingers of dust behind them.
struct Tile { face: u32, x: u32, y: u32, size: u32 };
@group(1) @binding(0) var noise: texture_3d<f32>;
@group(1) @binding(1) var<uniform> tile: Tile;
@group(1) @binding(2) var outSky: texture_storage_2d_array<rgba16float, write>;

fn n4(p: vec3f) -> vec4f { return textureSampleLevel(noise, rep, p, 0.0); }
fn cloud(p: vec3f, star: vec3f, fineOn: bool) -> f32 {
  let w = n4(p * 0.043 + 0.3).xyz; let q = p + w * 1.6; let a = n4(q * 0.071); let b = n4(q * 0.19 + a.zxy * 0.05);
  let hollow = length((p - star * 0.55) * vec3f(1.0, 1.0, 1.25)) - 3.8;
  var s = hollow * 0.42 + 1.9 * a.x + 1.3 * a.y + 0.9 * b.x + 0.62 * b.y;
  if (fineOn) { let c = n4(q * 0.61 + b.yzx * 0.05); let e = n4(q * 2.3 + c.zxy * 0.05); s += 0.50 * (0.32 - abs(c.x)) * 1.6 + 0.34 * c.y + 0.22 * c.z + 0.13 * c.w + 0.10 * e.x + 0.08 * e.y; }
  return exp(clamp(s * 1.9 - 1.2, -9.0, 3.2));
}
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let px = id.xy + vec2u(tile.x, tile.y); if (px.x >= tile.size || px.y >= tile.size) { return; }
  let uv = (vec2f(px) + 0.5) / f32(tile.size) * 2.0 - 1.0; var d: vec3f;
  switch (tile.face) { case 0u: { d = vec3f(1.0, -uv.y, -uv.x); } case 1u: { d = vec3f(-1.0, -uv.y, uv.x); } case 2u: { d = vec3f(uv.x, 1.0, uv.y); } case 3u: { d = vec3f(uv.x, -1.0, -uv.y); } case 4u: { d = vec3f(uv.x, -uv.y, 1.0); } default: { d = vec3f(-uv.x, -uv.y, -1.0); } }
  d = normalize(d); let star = S.ext.xyz * 3.4; var L = vec3f(0.0); var T = vec3f(1.0); let E = vec3f(0.62, 1.0, 1.45);
  var t = 0.4 + 0.10 * hash1(vec3u(px, tile.face));
  for (var i = 0; i < 150; i++) {
    let dt = 0.045 + t * 0.016; let p = d * t; let n = cloud(p, star, true);
    if (n > 0.002) {
      let to = star - p; let r2 = dot(to, to) + 0.06; let r = sqrt(r2); let dir = to / r; var col = 0.0; var s = 0.08;
      for (var k = 0; k < 6; k++) { if (s > r) { break; } col += cloud(p + dir * s, star, k < 3) * s * 0.55; s *= 1.62; }
      let uvl = exp(-col * 2.1); let soft = exp(-col * 0.55 * E); let flux = 5.0 / r2;
      let ion = uvl * flux; let em = n * n / (n + 0.6);
      var src = vec3f(1.0, 0.20, 0.17) * em * min(ion, 6.0) * 0.55 + vec3f(0.08, 0.62, 0.60) * em * ion * ion / (ion + 2.2) * 0.30;      // hydrogen and nitrogen; oxygen
      src += vec3f(0.55, 0.78, 1.25) * n * soft * flux * 0.10;                                                                      // dust that only reflects the star
      let tr = exp(-n * E * dt * 0.95); L += T * src * dt; T *= tr; if (max(T.x, T.y) < 0.01) { break; }
    }
    t += dt; if (t > 22.0) { break; }
  }
  let c = dot(d, S.ext.xyz); L += vec3f(0.62, 0.86, 1.35) * T * exp(-(1.0 - c) * 2500.0) * 30.0;
  textureStore(outSky, px, tile.face, vec4f(L * 0.02, dot(T, vec3f(0.333))));
}
