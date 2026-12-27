struct Net { @location(0) at: vec2f, @location(1) node: vec4f }
struct Through { @builtin(position) clip: vec4f, @location(0) p: vec3f }

/// Halfway to where the next coarser net begins, the net slides onto that one.
fn corner(v: Net) -> vec3f {
  let cell = v.node.z / CELLS; var q = v.node.xy + v.at * v.node.z; let share = smoothstep(0.72, 0.96, distance(vec3f(q, 0.0), B.eye) / v.node.w);
  q -= fract(v.at * CELLS * 0.5) * 2.0 * cell * share; return vec3f(q, ground_height(q, cell * (1.0 + share)));
}
@vertex fn ground_net(v: Net) -> Through { let p = corner(v); return Through(to_picture(p), p); }
@fragment fn ground_paint(v: Through) -> Laid {
  var at: Ground; at.up = vec3f(0.0, 0.0, 1.0); at.metres = v.p; at.step = max(B.dot * 1.5, 0.004); at.height = v.p.z;
  return lay_down(ground(at, v.p.xy, dpdx(v.p.xy), dpdy(v.p.xy), eased(1850.0, 2000.0, B.year)), v.p, IS_GROUND, -1e6, 1e9);
}
