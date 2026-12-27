// Where the dust of the disc begins to hide what lies under it, seen from above: the surface that the strokes lie on.
@group(1) @binding(0) var vol: texture_3d<f32>;
@group(1) @binding(1) var outSkin: texture_storage_2d<rgba16float, write>;
const DOWN = 40;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = textureDimensions(outSkin); if (id.x >= n.x || id.y >= n.y) { return; }
  let uv = (vec2f(id.xy) + 0.5) / vec2f(n); let r = exp(mix(S.volume.x, S.volume.y, uv.x)); let h = S.disc.z * pow(r, S.disc.w); let step = TOP / f32(DOWN);
  var over: array<f32, 41>; over[0] = 0.0;
  for (var k = 0; k < DOWN; k++) { let zh = TOP - (f32(k) + 0.5) * step; over[k + 1] = over[k] + exp2(textureSampleLevel(vol, pol3, vec3f(uv.x, uv.y, zh / TOP), 0.0).x) * step * h * r; }
  let all = over[DOWN]; let want = min(0.45, all * 0.5); var at = 0.0;
  for (var k = 0; k < DOWN; k++) { if (over[k + 1] >= want) { at = TOP - (f32(k) + (want - over[k]) / max(over[k + 1] - over[k], 1e-9)) * step; break; } }
  textureStore(outSkin, id.xy, vec4f(at * h * smoothstep(0.02, 0.25, all), all, h, 0.0));      // height as a share of the distance from the Sun
}
