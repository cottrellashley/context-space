struct Net { @location(0) at: vec2f, @location(1) node: vec4f }

/// Where a corner of the net stands. Halfway to where the next coarser net begins, it slides onto that net.
fn corner(v: Net, cells: f32) -> vec4f {
  let cell = v.node.z / cells;
  var q = v.node.xy + v.at * v.node.z;
  let d = distance(lay(q, 0.0), F.eye);
  let share = smoothstep(0.72, 0.96, d / v.node.w);
  let odd = fract(v.at * cells * 0.5) * 2.0;
  q -= odd * cell * share;
  return vec4f(q, cell * (1.0 + share), d);
}

