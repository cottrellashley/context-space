// How open each spot is to the sky, as far as the picture itself can tell: how high the things around it rise.
// After "Practical Realtime Strategies for Accurate Indirect Occlusion", Jimenez and others, 2016.

@group(1) @binding(0) var g_normal: texture_2d<f32>;
@group(1) @binding(1) var g_depth: texture_depth_2d;

fn seen_spot(px: vec2f) -> vec3f {
  let z = textureLoad(g_depth, vec2i(clamp(px, vec2f(0.0), F.size - 1.0)), 0); return spot_at((floor(px) + 0.5) / F.size, max(z, 1e-9));
}

/// The picture is half as large as the others.
fn whole_px(v: Full) -> vec2i { return vec2i(v.at.xy) * 2; }

/// Red is how open a spot is, and green how much sunlight the clouds let down to it.
@fragment fn openness(v: Full) -> @location(0) vec4f {
  let z = textureLoad(g_depth, whole_px(v), 0); if (z <= 0.0) { return vec4f(1.0); }
  let rel = spot_at((vec2f(whole_px(v)) + 0.5) / F.size, z); return vec4f(open_at(v), cloud_shade(rel + F.eye + vec3f(0.0, 0.0, F.globe), F.tune.y, length(rel) * F.pixel), 0.0, 1.0);
}

fn open_at(v: Full) -> f32 {
  let px = whole_px(v); let mid = vec2f(px) + 0.5; let z = textureLoad(g_depth, px, 0);
  let p = spot_at(mid / F.size, z); let far = length(p); let to_eye = -p / far; let n = normalize(textureLoad(g_normal, px, 0).xyz);
  // a hollow is looked at within four metres of a near spot, and wider for far ones
  let round_ = max(4.0, far * 0.02); let wide = min(round_ / (far * F.pixel), F.size.y * 0.16); if (wide < 2.0) { return 1.0; }
  let spin = chance(v.at.xy) * PI_AIR; let start = fract(chance(v.at.yx + 17.0) * 7.31); var sum = 0.0;
  let right = normalize(cross(vec3f(0.0, 0.0, 1.0), to_eye) + vec3f(1e-5, 0.0, 0.0)); let top = cross(to_eye, right);
  const SLICES = 3; const STEPS = 6;
  for (var s = 0; s < SLICES; s++) {
    let a = spin + f32(s) * PI_AIR / f32(SLICES); let d = vec2f(cos(a), sin(a));
    let along = right * d.x - top * d.y;
    let axis = normalize(cross(along, to_eye)); let flat_n = n - axis * dot(n, axis); let size_n = max(length(flat_n), 1e-4);
    let side = cross(to_eye, axis); let g = sign(dot(flat_n, -side)) * acos(clamp(dot(flat_n, to_eye) / size_n, -1.0, 1.0));
    var least = vec2f(cos(g + PI_AIR * 0.5), cos(g - PI_AIR * 0.5));
    for (var i = 0; i < STEPS; i++) {
      let t = (f32(i) + start) / f32(STEPS); let off = d * (t * t * wide + 1.2);
      for (var k = 0; k < 2; k++) {
        let q = seen_spot(mid + off * select(-1.0, 1.0, k == 0)) - p; let l = length(q); let c = dot(q / max(l, 1e-6), to_eye);
        let fade = clamp(1.0 - (l - round_ * 0.4) / (round_ * 0.6), 0.0, 1.0); let low = select(cos(g - PI_AIR * 0.5), cos(g + PI_AIR * 0.5), k == 0);
        if (k == 0) { least.x = max(least.x, mix(low, c, fade)); } else { least.y = max(least.y, mix(low, c, fade)); }
      }
    }
    let h1 = g + clamp(acos(clamp(least.x, -1.0, 1.0)) - g, -PI_AIR * 0.5, PI_AIR * 0.5); let h2 = g + clamp(-acos(clamp(least.y, -1.0, 1.0)) - g, -PI_AIR * 0.5, PI_AIR * 0.5);
    let area = (cos(g) + 2.0 * h1 * sin(g) - cos(2.0 * h1 - g)) * 0.25 + (cos(g) + 2.0 * h2 * sin(g) - cos(2.0 * h2 - g)) * 0.25;
    sum += size_n * area;
  }
  return clamp(sum / f32(SLICES), 0.0, 1.0);
}
