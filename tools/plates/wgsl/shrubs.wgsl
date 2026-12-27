@group(1) @binding(0) var leaf_map: texture_2d<f32>;
struct Sprig { @location(0) at: vec3f, @location(1) out: vec3f, @location(2) uv: vec2f, @location(3) stand: vec3f, @location(4) own: vec2f }
struct Leafy { @builtin(position) clip: vec4f, @location(0) p: vec3f, @location(1) normal: vec3f, @location(2) uv: vec2f, @location(3) more: vec3f }

/// The last shrubs before the edge of what is known of them grow smaller, so that no line shows where they end.
fn sized(stand: vec3f, own: vec2f) -> f32 { return own.x * 65.535 * eased(1000.0, 860.0, max(abs(stand.x), abs(stand.y))); }
@vertex fn shrub_net(v: Sprig) -> Leafy {
  let g = shrub_place(v.at, v.out, sized(v.stand, v.own), v.own.y, 0.0); let p = v.stand + g.at; return Leafy(to_picture(p), p, g.normal, v.uv, vec3f(v.own.y, g.inner, v.at.z));
}
@fragment fn shrub_paint(v: Leafy, @builtin(front_facing) front: bool) -> Laid {
  let size_ = max(fwidth(v.uv.x), fwidth(v.uv.y)) * f32(textureDimensions(leaf_map).x); var leaf = textureSampleLevel(leaf_map, smooth_stop, v.uv, clamp(log2(max(size_, 1.0)) - 0.5, 0.0, 5.0));
  let dice = random_of(u32(v.clip.x) * 4099u + u32(v.clip.y), u32(B.step.x) + 5u).x; if (leaf.a < mix(0.42, 0.12 + 0.6 * dice, clamp(size_ - 1.0, 0.0, 1.0))) { discard; }
  leaf = vec4f(leaf.rgb / max(leaf.a, 0.05), leaf.a);
  let face = normalize(cross(dpdx(v.p), dpdy(v.p))); let along = normalize(cross(face, vec3f(0.31, 0.2, 0.93)));
  let n = normalize(normalize(v.normal) + 0.4 * select(-face, face, dot(face, v.normal) > 0.0) + (leaf.g - 0.5) * 1.1 * along);
  return lay_down(shrub_surface(leaf, n, v.more.x, v.more.y, v.more.z), v.p, IS_PLANT, -1e6, 1e9);
}
