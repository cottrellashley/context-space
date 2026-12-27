// What throws shadows. It is put in its place once, and then the Sun looks at it from many sides.

@group(1) @binding(0) var<storage, read> from_: array<f32>;
@group(1) @binding(1) var<storage, read_write> to_: array<f32>;
@group(1) @binding(2) var<storage, read> stones: array<Stone>;
struct Stand { at: vec3f, turn: f32 }
@group(1) @binding(3) var<uniform> stand: Stand;

fn put(i: u32, p: vec3f) { let q = p - B.middle.xyz; to_[i * 3u] = q.x; to_[i * 3u + 1u] = q.y; to_[i * 3u + 2u] = q.z; }

const NET = u32(CELLS) + 1u;
/// The corners of the ground, piece by piece. Halfway to where the next coarser net begins, the net slides onto that one.
@compute @workgroup_size(64) fn put_ground(@builtin(global_invocation_id) id: vec3u) {
  let i = id.y * 65535u * 64u + id.x; if (i * 3u + 2u >= arrayLength(&to_)) { return; } let n = i / (NET * NET); let k = i % (NET * NET);
  let node = vec4f(from_[n * 4u], from_[n * 4u + 1u], from_[n * 4u + 2u], from_[n * 4u + 3u]); let at = vec2f(f32(k % NET), f32(k / NET)) / CELLS;
  let cell = node.z / CELLS; var q = node.xy + at * node.z; let share = smoothstep(0.72, 0.96, distance(vec3f(q, 0.0), B.eye) / node.w);
  q -= fract(at * CELLS * 0.5) * 2.0 * cell * share; put(i, vec3f(q, ground_height(q, cell * (1.0 + share))));
}
/// The corners of the parts of a thing, as they stand in this year. What is not there is put out of sight.
@compute @workgroup_size(64) fn put_parts(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x; if (i * 3u + 2u >= arrayLength(&to_)) { return; } let j = i * 8u; let s = stones[u32(from_[j + 7u])];
  let k = stone_place(s, vec3f(from_[j], from_[j + 1u], from_[j + 2u]), vec3f(from_[j + 3u], from_[j + 4u], from_[j + 5u]), B.year, true); if (!k.here) { put(i, vec3f(1e7)); return; }
  let c = cos(stand.turn); let t = sin(stand.turn); put(i, vec3f(k.at.x * c - k.at.y * t, k.at.x * t + k.at.y * c, k.at.z) + stand.at);
}

@vertex fn thrown(@location(0) at: vec3f) -> @builtin(position) vec4f { return B.sun * vec4f(at, 1.0); }
@vertex fn thrown_near(@location(0) at: vec3f) -> @builtin(position) vec4f { return B.sun_parts * vec4f(at, 1.0); }
/// A shrub throws its shadow as a plain dome.
@vertex fn dome(@location(0) at: vec3f, @location(1) stand_: vec3f, @location(2) own: vec2f) -> @builtin(position) vec4f {
  let r = own.x * 65.535 * eased(1000.0, 860.0, max(abs(stand_.x), abs(stand_.y))); return B.sun * vec4f(stand_ + at * vec3f(1.0, 1.0, mix(0.62, 1.15, fract(own.y * 17.31))) * r - B.middle.xyz, 1.0);
}
