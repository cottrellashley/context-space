@group(1) @binding(0) var leaf_map: texture_2d<f32>;

struct Sprig { @location(0) at: vec3f, @location(1) out: vec3f, @location(2) uv: vec2f, @location(3) stand: vec3f, @location(4) own: vec2f }
struct Leafy { @builtin(position) clip: vec4f, @location(0) p: vec3f, @location(1) normal: vec3f, @location(2) uv: vec2f, @location(3) more: vec3f, @location(4) now: vec3f, @location(5) before: vec3f }

fn sized(stand: vec3f, own: vec2f) -> f32 { let d = distance(stand, F.eye); return own.x * 65.535 * eased(900.0, 640.0, d); }

@vertex fn shrub_net(v: Sprig) -> Leafy {
  let r = sized(v.stand, v.own); let g = shrub_place(v.at, v.out, r, v.own.y, F.beat); let e = v.stand + g.at - F.eye; var o: Leafy;
  o.p = e; o.clip = F.clip * vec4f(e, 1.0); o.normal = g.normal; o.uv = v.uv; o.more = vec3f(v.own.y, g.inner, v.at.z); o.now = (F.still * vec4f(e, 1.0)).xyw; o.before = (F.last * vec4f(v.stand + g.at - F.eye_last, 1.0)).xyw; return o;
}
struct Dark { @builtin(position) clip: vec4f, @location(0) uv: vec2f }
@vertex fn shrub_shade(v: Sprig) -> Dark {
  let g = shrub_place(v.at, v.out, sized(v.stand, v.own), v.own.y, F.beat); return Dark(SHADE * vec4f(v.stand + g.at, 1.0), v.uv);
}
@fragment fn shrub_dark(v: Dark) { if (textureSample(leaf_map, smooth_stop, v.uv).a < 0.35) { discard; } }

@fragment fn shrub_paint(v: Leafy, @builtin(front_facing) front: bool) -> Painted {
  let size_ = max(fwidth(v.uv.x), fwidth(v.uv.y)) * f32(textureDimensions(leaf_map).x); var leaf = textureSampleLevel(leaf_map, smooth_stop, v.uv, clamp(log2(max(size_, 1.0)) - 0.5, 0.0, 5.0));
  // far leaves are smaller than a pixel. Their share of it is met by chance, which the many pictures even out
  if (leaf.a < mix(0.42, 0.12 + 0.6 * chance(v.clip.xy + v.more.x * 91.0), clamp(size_ - 1.0, 0.0, 1.0))) { discard; }
  leaf = vec4f(leaf.rgb / max(leaf.a, 0.05), leaf.a);
  let face = normalize(cross(dpdx(v.p), dpdy(v.p))) * -1.0; let along = normalize(cross(face, vec3f(0.31, 0.2, 0.93)));
  let n = normalize(normalize(v.normal) + 0.4 * select(-face, face, dot(face, v.normal) > 0.0) + (leaf.g - 0.5) * 1.1 * along);
  let s = shrub_surface(leaf, n, v.more.x, v.more.y, v.more.z); return paint(s, 0.3, v.now, v.before);
}
