// How a solid thing is drawn: a wash in a few tones, and lines ruled along it that keep about the same distance on the picture.
fn washes(t: f32, many: f32) -> f32 { let f = t * many; let i = floor(f); return (i + smoothstep(0.30, 0.70, f - i)) / many; }
fn ruled(s: f32, grade: f32, much: f32, apart: f32) -> f32 {
  let level = log2(max(grade * apart, 1e-9)); let whole = floor(level); let part = level - whole; let size = exp2(whole + 1.0); let u = s / size; let g = max(grade / size, 1e-9);
  let away = 0.5 - abs(fract(u) - 0.5); let other = 0.5 - abs(fract(u + 0.5) - 0.5); let half = much * mix(1.0, 2.0, part) * apart * 0.25; let second = half * (1.0 - part);
  return max(clamp(half + 0.5 - away / g, 0.0, 1.0) * min(half * 2.0, 1.0), clamp(second + 0.5 - other / g, 0.0, 1.0) * min(second * 2.0, 1.0));
}
// What a line is ruled along: how far round from the axis, lifted by the ground under it.
fn along(p: vec3f, h: f32) -> f32 { return asin(clamp(dot(p, W.axis.xyz), -1.0, 1.0)) + W.axis.w * h; }
fn noise(p: vec3f) -> f32 { let i = floor(p); let f = p - i; let w = f * f * (3.0 - 2.0 * f); var c: array<f32, 8>; for (var k = 0u; k < 8u; k++) { let q = vec3i(i) + vec3i(i32(k & 1u), i32((k >> 1u) & 1u), i32(k >> 2u)); c[k] = hash1(u32(q.x * 73856093) ^ u32(q.y * 19349663) ^ u32(q.z * 83492791)); }
  return mix(mix(mix(c[0], c[1], w.x), mix(c[2], c[3], w.x), w.y), mix(mix(c[4], c[5], w.x), mix(c[6], c[7], w.x), w.y), w.z) * 2.0 - 1.0; }
