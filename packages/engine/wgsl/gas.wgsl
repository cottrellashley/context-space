// Follows each line of sight through a volume, and adds up what `medium` says of each stretch. In front of this stand the
// space that it fills, and `stride`.

/// How far away everything solid is.
@group(3) @binding(0) var solids: texture_depth_2d;

struct Full {
  @builtin(position) at: vec4f,
  @location(0) uv: vec2f,
}
@vertex fn whole(@builtin(vertex_index) i: u32) -> Full {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y));
}

/// What a line of sight has met. Distances are told in the room, from where the line begins.
struct Seen {
  @location(0) light: vec4f,
  /// Where the gas begins, where a good part of it has been passed, where hardly anything comes through any more, and where it ends.
  @location(1) marks: vec4f,
}
@fragment fn gas(in: Full) -> Seen {
  begin();
  let px = in.uv * room.size;
  let depth = textureLoad(solids, vec2u(px), 0);
  let ray = ray_at(in.uv);
  // the same line in the space of the thing
  let m = its.thing.out_;
  let from_ = from_room(ray.at - vec3f(m[0].w, m[1].w, m[2].w)) / its.thing.scale;
  let toward = normalize(from_room(ray.toward));
  let scale = its.thing.scale;
  var until = 1e30;
  if (depth > 0.0) { until = distance(place_of(px, depth), ray.at) / scale; }

  let span = through_all(from_, toward);
  let end = min(span.y, until);
  let start = max(span.x, 0.0);
  var t = start;
  var seen = unseen(t);
  var first = NEVER;
  var back = NEVER;
  for (var k = 0; k < 4000; k++) {
    if (t >= end || max(seen.through.x, seen.through.z) < 0.003) { break; }
    let wide = eye.pixel * SHARE * select(t, 1.0, eye.parallel > 0.5);
    let long = min(max(stride(from_ + toward * t, toward), wide * 0.02) * STRETCHED, end - t);
    var g = through_medium(medium(Stretch(from_ + toward * (t + 0.5 * long), long, toward, wide)), long);
    g.depth += t;
    seen = before(seen, g);
    t += long;
    if (first == NEVER && seen.through.y < FIRST) { first = t * scale; }
    if (back == NEVER && seen.through.y < BACK) { back = t * scale; }
  }
  if (t <= start) { return Seen(vec4f(0.0, 0.0, 0.0, 1.0), vec4f(NEVER)); }
  return Seen(vec4f(seen.light, grey(seen.through)), vec4f(start * scale, first, back, t * scale));
}
