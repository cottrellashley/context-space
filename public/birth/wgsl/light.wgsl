// How much dust lies between each spot and the Sun, and between it and the open sky. The Sun is at the middle of the grid,
// so its light runs along lines of equal z/r, and one pass outward gives every shadow in the disc.
@group(1) @binding(0) var vol: texture_3d<f32>;
@group(1) @binding(1) var outLight: texture_storage_3d<rgba16float, write>;
@compute @workgroup_size(4, 4, 1) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = textureDimensions(outLight); if (id.x >= n.y || id.y >= n.z) { return; }
  let dl = (S.volume.y - S.volume.x) / f32(n.x); let v = (f32(id.y) + 0.5) / f32(n.z); let zr = S.volume.z * v * sqrt(v);
  let phi = (f32(id.x) + 0.5) / f32(n.y); var tau = 0.0;
  for (var i = 0u; i < n.x; i++) {
    let lu = (f32(i) + 0.5) / f32(n.x); let r = exp(mix(S.volume.x, S.volume.y, lu)); let h = S.disc.z * pow(r, S.disc.w); let zh = zr / h;
    var part = 0.0; var up = 0.0;
    if (zh < TOP) {
      part = exp2(textureSampleLevel(vol, pol3, vec3f(lu, phi, zh / TOP), 0.0).x) * r * dl * sqrt(1.0 + zr * zr);
      var z = zh; for (var k = 0; k < 9; k++) { let s = 0.22 + 0.16 * f32(k); z += s * 0.5; if (z >= TOP) { break; } up += exp2(textureSampleLevel(vol, pol3, vec3f(lu, phi, z / TOP), 0.0).x) * s * h * r; z += s * 0.5; }
    }
    textureStore(outLight, vec3u(i, id.x, id.y), vec4f(min(tau + 0.5 * part, 6e4), min(up, 6e4), 0.0, 0.0));
    tau += part;
  }
}
