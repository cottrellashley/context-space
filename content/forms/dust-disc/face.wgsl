
// The face of the disc, which the strokes lie on: how high it is where the dust begins to hide what is under it, as a
// share of the distance. The small lumps are taken out, so that a line runs over it as a hand would draw it. y is how
// much dust there is.

fn fill(at: vec3u) -> vec4f {
  let uv = (vec2f(at.xy) + 0.5) / vec2f(256.0, 192.0);
  var sum = vec4f(0.0);
  var all = 0.0;
  for (var y = -2.0; y <= 2.0; y += 1.0) {
    for (var x = -2.0; x <= 2.0; x += 1.0) {
      let c = column(vec2f(uv.x + x * 0.012, inside(uv.y + y * 0.0045, 384.0)));
      let much = exp(-0.35 * (x * x + y * y));
      let high = height_of(min(0.45, c.x * 0.5) / max(c.x, 1e-6)) * c.z;
      sum += much * vec4f(high * smoothstep(0.02, 0.25, c.x), c.x, c.z, 0.0);
      all += much;
    }
  }
  return sum / all;
}
