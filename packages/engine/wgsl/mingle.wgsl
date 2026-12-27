// Joins several volumes along each line of sight. Two clouds may lie inside each other: where they do, each takes from the
// light of the other. Between two marks a volume is taken to be even.

@group(1) @binding(0) var lights: texture_2d_array<f32>;
@group(1) @binding(1) var marks: texture_2d_array<f32>;

struct Seen { @location(0) light: vec4f, @location(1) marks: vec4f }
@vertex fn whole(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(f32((i << 1u) & 2u), f32(i & 2u)) * 2.0 - 1.0, 0.0, 1.0);
}

@fragment fn mingle(@builtin(position) at: vec4f) -> Seen {
  let px = vec2u(at.xy);
  let count = min(textureNumLayers(lights), MOST);
  var light: array<vec4f, MOST>;
  var mark: array<vec4f, MOST>;
  var stops: array<f32, 4 * MOST>;
  var n = 0u;
  for (var i = 0u; i < count; i++) {
    light[i] = textureLoad(lights, px, i, 0);
    mark[i] = textureLoad(marks, px, i, 0);
    for (var k = 0u; k < 4u; k++) {
      let v = mark[i][k];
      if (v >= NEVER) { continue; }
      // put in its place among those that are there
      var j = n;
      while (j > 0u && stops[j - 1u] > v) { stops[j] = stops[j - 1u]; j--; }
      stops[j] = v;
      n++;
    }
  }
  if (n == 0u) { return Seen(vec4f(0.0, 0.0, 0.0, 1.0), vec4f(NEVER)); }
  var sum = vec3f(0.0);
  var through = 1.0;
  var out = vec4f(stops[0], NEVER, NEVER, stops[n - 1u]);
  for (var j = 1u; j < n; j++) {
    let a = stops[j - 1u];
    let b = stops[j];
    if (b <= a) { continue; }
    var lost = 0.0;
    var gives = vec3f(0.0);
    for (var i = 0u; i < count; i++) {
      if (mark[i].x >= NEVER) { continue; }
      let x = left_at(light[i].w, mark[i], a);
      let y = left_at(light[i].w, mark[i], b);
      let own = log(max(x, 1e-6) / max(y, 1e-6));
      lost += own;
      // of its light, as much as it hides here, or by length where it hides next to nothing
      let share = select((x - y) / max(1.0 - light[i].w, 1e-6), (b - a) / (mark[i].w - mark[i].x), light[i].w > 0.999);
      let there = a >= mark[i].x && b <= mark[i].w;
      if (there) { gives += light[i].rgb * share * select(own / max(x - y, 1e-6), 1.0, own < 1e-3); }
    }
    let kept = select((1.0 - exp(-lost)) / max(lost, 1e-6), 1.0, lost < 1e-3);
    sum += through * gives * kept;
    through *= exp(-lost);
    if (out.y == NEVER && through < FIRST) { out.y = b; }
    if (out.z == NEVER && through < BACK) { out.z = b; }
  }
  return Seen(vec4f(sum, through), out);
}
