// How much dust lies between each spot and the Sun, and between it and the open sky. The Sun is at the middle of the grid,
// so its light runs along the rows, and one pass outward gives every shadow in the disc.
@group(1) @binding(0) var vol: texture_3d<f32>;
@group(1) @binding(1) var outLight: texture_storage_3d<rgba16float, write>;
var<workgroup> dummy: u32;
@compute @workgroup_size(4, 4, 1) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = textureDimensions(vol); let dl = (S.volume.y - S.volume.x) / f32(n.x);
  if (id.x >= n.y || id.y >= n.z) { return; }
  var tau = 0.0;
  for (var i = 0u; i < n.x; i++) {
    let r = exp(S.volume.x + (f32(i) + 0.5) * dl); let zr = (f32(id.y) + 0.5) / f32(n.z) * S.volume.z;
    let d = textureLoad(vol, vec3u(i, id.x, id.y), 0).x; let part = d * r * dl * sqrt(1.0 + zr * zr);
    // straight up, in a few strides
    var up = 0.0; let dz = S.volume.z / f32(n.z) * r;
    for (var k = 0u; k < 10u; k++) {
      let a = f32(id.y) + f32(k) * f32(k + 1u) * 0.5 + 0.5; if (a >= f32(n.z)) { break; }
      up += textureLoad(vol, vec3u(i, id.x, u32(a)), 0).x * dz * f32(k + 1u);
    }
    textureStore(outLight, vec3u(i, id.x, id.y), vec4f(min(tau + 0.5 * part, 6e4), min(up, 6e4), 0.0, 0.0));
    tau += part;
  }
}
