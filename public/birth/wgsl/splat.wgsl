// The surface of melted worlds, laid down as overlapping spots, one for each bit of rock.
struct V { @builtin(position) pos: vec4f, @location(0) q: vec2f, @location(1) @interpolate(flat) i: vec4f, @location(2) @interpolate(flat) face: vec4f, @location(3) @interpolate(flat) mark: vec4f };
@group(1) @binding(0) var front: texture_depth_2d;
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> V {
  let s = isNow(i); let q = vec2f(f32(v & 1u), f32(v >> 1u)) * 2.0 - 1.0; let gap = pow(W.bit.x / (s.dense / 23095.0), 1.0 / 3.0); let there = smoothstep(120.0, 900.0, s.dense);
  let r = min(gap * 1.55, 0.16) * there; if (r <= 0.0) { return V(vec4f(2.0, 2.0, 2.0, 1.0), q, vec4f(0.0), vec4f(0.0), vec4f(0.0)); }
  let p = whereAt(i, 4u); let c = clip(p + (W.right.xyz * q.x + W.up.xyz * q.y) * r);
  return V(c, q, vec4f(r, dot(p - W.eye.xyz, W.fwd.xyz), s.heat, there), vec4f(s.face, 0.0), unpack4x8snorm(first[i]));
}
struct D { @builtin(frag_depth) z: f32 };
fn bulge(v: V) -> f32 { let d = dot(v.q, v.q); if (d >= 1.0) { return -1.0; } return v.i.y - sqrt(1.0 - d) * v.i.x * 0.55; }
@fragment fn deep(v: V) -> D { let z = bulge(v); if (z <= NEAR || dot(v.q, v.q) > 0.72) { discard; } return D(NEAR / z); }
struct Laid { @location(0) face: vec4f, @location(1) mark: vec4f, @location(2) more: vec4f };
@fragment fn lay(v: V) -> Laid {
  let z = bulge(v); if (z <= NEAR) { discard; } let f = NEAR / max(textureLoad(front, vec2i(v.pos.xy), 0), 1e-9); if (z > f + v.i.x * 0.9) { discard; }
  let k = pow(1.0 - dot(v.q, v.q), 2.0); return Laid(vec4f(v.face.xyz, 1.0) * k, vec4f(v.mark.xyz, log2(v.i.z / 250.0) / 6.0) * k, vec4f(v.mark.w * 127.0, f, 0.0, 0.0) * k);
}
