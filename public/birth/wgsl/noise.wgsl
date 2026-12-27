// Four octaves of gradient noise that repeat, one in each channel, made once.
@group(1) @binding(0) var outTex: texture_storage_3d<rgba16float, write>;
fn grad(c: vec3i, n: i32, seed: u32) -> vec3f { let w = vec3u(((c % n) + n) % n); return normalize(hash3(vec3u(w.x + seed * 131u, w.y + seed * 57u, w.z + seed * 17u)) * 2.0 - 1.0 + 1e-4); }
fn perlin(p: vec3f, n: i32, seed: u32) -> f32 {
  let i = vec3i(floor(p)); let f = fract(p); let u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  var r = 0.0;
  for (var k = 0; k < 8; k++) {
    let o = vec3i(k & 1, (k >> 1) & 1, (k >> 2) & 1); let g = grad(i + o, n, seed);
    let w = mix(1.0 - u, u, vec3f(o)); r += dot(g, f - vec3f(o)) * w.x * w.y * w.z;
  }
  return r * 1.5;
}
@compute @workgroup_size(4, 4, 4) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = vec3f(textureDimensions(outTex)); let p = (vec3f(id) + 0.5) / n;
  textureStore(outTex, id, vec4f(perlin(p * 4.0, 4, 1u), perlin(p * 8.0, 8, 2u), perlin(p * 16.0, 16, 3u), perlin(p * 32.0, 32, 4u)));
}
