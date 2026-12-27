// The rolling shapes that clouds are cut from. It is worked out once, and fits together at every side.
// Red is broad billows, green finer ones, blue the finest.

@group(0) @binding(0) var out: texture_storage_3d<rgba8unorm, write>;

fn puffs(p: vec3f, many: i32) -> f32 {
  let q = p * f32(many); let at = vec3i(floor(q)); let f = fract(q); var near = 1.0;
  for (var z = -1; z <= 1; z++) { for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let s = vec3i(x, y, z); let c = (at + s + many) % many; let d = vec3f(s) + random(c + many * 31) - f; near = min(near, dot(d, d));
  } } }
  return 1.0 - sqrt(near);
}
@compute @workgroup_size(4, 4, 4) fn roll(@builtin(global_invocation_id) id: vec3u) {
  let n = vec3f(textureDimensions(out)); let p = (vec3f(id) + 0.5) / n; var wavy = 0.0; var a = 0.5;
  for (var o = 0; o < 4; o++) { let m = 4 << u32(o); wavy += a * bumps(p * f32(m), vec3i(m)).w; a *= 0.55; }
  let w1 = puffs(p, 5); let w2 = puffs(p, 11); let w3 = puffs(p, 23); let w4 = puffs(p, 41);
  let billow = w1 * 0.60 + w2 * 0.28 + w3 * 0.12; let wave = clamp(0.5 + wavy * 1.15, 0.0, 1.0);
  // a wave whose hollows are filled with billows
  let broad = clamp(billow + (1.0 - billow) * (wave * 1.25 - 0.25), 0.0, 1.0);
  textureStore(out, id, vec4f(broad, w2 * 0.6 + w3 * 0.4, w3 * 0.55 + w4 * 0.45, wave));
}
