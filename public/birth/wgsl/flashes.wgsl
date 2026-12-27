// A blow that has just fallen: short rays ruled out from where it fell, which open and fade.
struct V { @builtin(position) pos: vec4f, @location(0) at: vec2f, @location(1) @interpolate(flat) n: u32 };
@group(1) @binding(0) var<storage, read> blows: array<array<vec4f, 2>>;      // where, and how large; how far it has faded, 1 to 0
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  let b = blows[n]; let c = vec2f(f32(i & 1u), f32(i >> 1u)) * 2.0 - 1.0; let d = normalize(b[0].xyz); let p = W.viewProj * vec4f(d, 1.0); if (p.w <= 1e-5 || dot(W.eye.xyz - d, d) < 0.0) { return V(vec4f(2.0, 2.0, 2.0, 1.0), vec2f(0.0), n); }
  let r = b[0].w / 1737.4 / (W.up.w * p.w) * 450.0 * 2.2 + 12.0; return V(vec4f(p.xy / p.w + c * r / 450.0 * vec2f(W.size.y * W.size.z, 1.0), 0.0, 1.0), c * r, n);
}
@fragment fn fs(v: V) -> @location(0) vec4f {
  let b = blows[v.n]; let left = b[1].x; let u = unit(); let far = length(v.at); let R = (b[0].w / 1737.4 / (W.up.w * length(W.eye.xyz - normalize(b[0].xyz))) * 450.0 + 4.0) * (0.45 + 0.75 * sqrt(1.0 - left)); let m = clamp(floor(R * 1.1), 11.0, 44.0); let t = (atan2(v.at.y, v.at.x) / TAU + 0.5) * m; let h = hash1(u32(floor(t)) + u32(b[1].y) * 91u); let k = (far - R * (0.35 + 0.45 * (1.0 - left))) / (R * (0.35 + 0.75 * h * h));
  var a = 0.0; if (k > 0.0 && k < 1.0) { let half = (1.0 - k) * 1.1 * min(1.0, k * 8.0); a = clamp(half * u + 0.5 - abs(fract(t) - 0.5) / m * TAU * far * u, 0.0, 1.0) * min(half * u * 2.0, 1.0); }
  a = max(a, clamp((R * 0.30 * left * left - far) * u + 0.5, 0.0, 1.0)) * smoothstep(0.0, 0.3, left); return vec4f(mix(vec3f(1.0, 0.62, 0.28), vec3f(1.0, 0.95, 0.84), left) * a, a);
}
