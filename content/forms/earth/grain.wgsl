struct Rough { slope: vec3f, high: f32 }

/// Bumps of all sizes from `size` down to what a pixel can show, each `keep` times as high as the one before. Each size is
/// turned against the last, so that no grain runs one way.
fn grain(p: vec3f, size: f32, keep: f32, step: f32, count: i32) -> Rough {
  var turns = mat3x3f(1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0); let q = p / size; var s = size; var a = 1.0; var o = Rough(vec3f(0.0), 0.0);
  for (var i = 0; i < count; i++) {
    let much = seen_at(s, step); if (much <= 0.0) { break; }
    let b = bumps(turns * q + f32(i) * vec3f(17.3, 5.1, 11.9), FAR_ROUND); o.slope += (b.xyz * turns) * (s / size) * a * much; o.high += b.w * a * much;
    turns = TWIST * turns; s *= 0.5; a *= keep;
  }
  return o;
}
