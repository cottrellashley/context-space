// Follows each line of sight through the gas, and adds up what `medium` says of each stretch.

struct Full {
  @builtin(position) at: vec4f,
  @location(0) uv: vec2f,
}
@vertex fn vs(@builtin(vertex_index) i: u32) -> Full {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y));
}

struct Along {
  seen: Glow,
  /// How far away hardly anything comes through any more.
  back: f32,
  steps: f32,
}
fn along(toward: vec3f, wide: f32, until: f32) -> Along {
  let span = through_box(eye.at, toward, BOX);
  let end = min(span.y, until);
  var t = max(span.x, 0.0);
  var out = Along(unseen(t), 1e9, 0.0);
  for (var k = 0; k < 4000; k++) {
    if (t >= end || max(out.seen.through.x, out.seen.through.z) < 0.003) { break; }
    let long = min(max(stride(eye.at + toward * t, toward), t * wide * 0.02) * STRETCHED, end - t);
    let s = Stretch(eye.at + toward * (t + 0.5 * long), long, toward, wide * t);
    var g = through_medium(medium(s), long);
    g.depth += t;
    out.seen = before(out.seen, g);
    t += long;
    out.steps += 1.0;
    if (out.back > 1e8 && out.seen.through.y < 0.15) { out.back = t; }
  }
  return out;
}

struct Out {
  @location(0) light: vec4f,
  @location(1) depth: vec4f,
}
@fragment fn fs(in: Full) -> Out {
  begin();
  let q = in.uv * 2.0 - 1.0;
  let toward = normalize(raw[10].xyz + raw[8].xyz * q.x - raw[9].xyz * q.y);
  let wide = eye.pixel * raw[9].w / f32(textureSize());
  let hit = through_ball(eye.at, toward, lamp.radius);
  let a = along(toward, wide, select(1e9, hit.x, hit.y > hit.x && hit.x > 0.0));
  return Out(vec4f(a.seen.light, grey(a.seen.through)), vec4f(a.seen.depth, min(a.back, 6e4), a.steps, 1.0));
}
/// How many rows this picture has.
fn textureSize() -> u32 { return u32(ceil(raw[9].w * SHARE)); }

/// How much of the light of the star, and of each spark, comes through to the eye.
struct Lit { at: vec3f, radius: f32, light: vec3f, through: f32 }
@group(1) @binding(0) var<storage, read_write> lamps_out: array<Lit, 5>;
@compute @workgroup_size(5) fn lamps_through(@builtin(global_invocation_id) id: vec3u) {
  begin();
  let s = lamps_out[id.x];
  let way = s.at - eye.at;
  let a = along(normalize(way), 0.0, length(way) - s.radius);
  lamps_out[id.x].through = grey(a.seen.through);
}
