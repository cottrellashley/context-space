// Lays craters down on the six sides of a cube round the Moon, oldest first, each over what was there. x is the height of the ground
// in kilometres, y how high dark lava has come up, where 0 is 6 km below and 1 is 2 km above. It fills only what lies lower. The second pass keeps the number of the last crater that has touched each spot.
struct Side { fwd: vec4f, right: vec4f, up: vec4f };
@group(0) @binding(0) var<uniform> side: Side;
@group(0) @binding(1) var<storage, read> list: array<array<u32, 4>>;
struct V { @builtin(position) pos: vec4f, @location(0) at: vec2f, @location(1) @interpolate(flat) c: vec4f, @location(2) @interpolate(flat) k: vec4f };      // c: width in km, seed, kind, inner ring
fn spot(b: array<u32, 4>) -> vec3f { return normalize(vec3f(unpack2x16snorm(b[0]), unpack2x16snorm(b[1]).x)); }
fn wide(b: array<u32, 4>) -> f32 { return 10.0 * exp(f32(b[1] >> 16u) / 65535.0 * log(300.0)); }
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  let b = list[n]; let c = spot(b); let D = wide(b); let more = b[3]; let kind = f32((more >> 8u) & 3u); let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 2.0 - 1.0;
  let ext = min(D * 0.5 / MOON * select(1.9, 1.5, kind == 2.0), 1.35); let t = normalize(cross(select(vec3f(0.0, 0.0, 1.0), vec3f(1.0, 0.0, 0.0), abs(c.z) > 0.9), c)); let s = cross(c, t); let d = c + (t * q.x + s * q.y) * tan(ext);
  let w = dot(d, side.fwd.xyz); return V(vec4f(dot(d, side.right.xyz), dot(d, side.up.xyz), 0.5 * w, w), q * tan(ext), vec4f(D, f32(more & 255u), kind, f32((more >> 10u) & 31u) / 31.0), vec4f(f32(n), 1.0, 0.0, 0.0));
}
@fragment fn lay(v: V) -> @location(0) vec4f {
  let D = v.c.x; let far = atan(length(v.at)) * MOON; let a = atan2(v.at.y, v.at.x); let r = far / (D * 0.5 * edge(a, v.c.y, select(0.035, 0.05, D > 250.0))); if (r > 1.9) { discard; }
  let h = crater(r, a, D, v.c.y, v.c.z == 1.0, v.c.w); let w = h.y * v.k.y; return vec4f(h.x * v.k.y * w, 0.0, 0.0, w);
}
@fragment fn lava(v: V) -> @location(0) vec4f { let r = atan(length(v.at)) * MOON / (v.c.x * 0.5 * edge(atan2(v.at.y, v.at.x), v.c.y, 0.07)); return vec4f(0.0, (6.6 + 1.4 * v.c.w) / 8.0 * (1.0 - smoothstep(0.70, 1.45, r)), 0.0, 0.0); }
@fragment fn last(v: V) -> @location(0) u32 {
  let far = atan(length(v.at)) * MOON; let a = atan2(v.at.y, v.at.x); let r = far / (v.c.x * 0.5 * edge(a, v.c.y, select(0.035, 0.05, v.c.x > 250.0))); if (r > 1.03) { discard; } return u32(v.k.x) + 1u;
}
