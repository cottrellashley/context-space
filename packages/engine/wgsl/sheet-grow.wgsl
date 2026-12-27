// Opens the tree. A tile has 16 strokes across the flow and 4 along it. It asks `path` where its corners are, so it knows
// nothing of what flows.
@group(3) @binding(0) var<storage, read_write> heads: Heads;
@group(3) @binding(1) var<storage, read_write> tiles: array<vec4u>;
@group(3) @binding(2) var<storage, read_write> chosen: array<vec4u>;

fn push(t: vec4u) {
  let i = atomicAdd(&heads.tail, 1u);
  if (i < TILES) { tiles[i] = t; }
}
@compute @workgroup_size(16) fn grow(@builtin(global_invocation_id) id: vec3u) {
  begin();
  let i = heads.start + id.x;
  if (i >= heads.end) { return; }
  let t = tiles[i];
  let cell = 1.0 / (SHEET * f32(1u << t.x));
  let from_ = vec2f(t.yz) * vec2f(16.0, 4.0) * cell;
  if (from_.x >= 1.0) { return; }
  let size = vec2f(min(16.0 * cell.x, 1.0 - from_.x), 4.0 * cell.y);

  var spots: array<vec3f, 9>;
  var gaps: array<f32, 9>;
  var middle = vec3f(0.0);
  for (var k = 0u; k < 9u; k++) {
    let share = vec2f(f32(k % 3u), f32(k / 3u)) * 0.5;
    var bit = Bit(0u, from_ + share * size, t.x, vec3f(0.5));
    // the ends go as far as a bit can be carried from there
    let carried = (share.y - 0.5) * stay(bit) * 1.4;
    spots[k] = path(bit, carried).at;
    bit.at.x += select(cell.x, -cell.x, share.x > 0.75);
    gaps[k] = distance(path(bit, carried).at, spots[k]);
    middle += spots[k] / 9.0;
  }
  var ball = 0.0;
  for (var k = 0u; k < 9u; k++) { ball = max(ball, distance(spots[k], middle)); }
  ball *= 1.15;
  // outside the view
  let p = to_room(middle);
  let wide = ball * its.thing.scale;
  let w = 1.0 + room.near * dot(p, room.toward);
  let x = abs(dot(p, room.right)) * room.wide - w;
  let y = abs(dot(p, room.up)) * room.high - w;
  if (w < -wide * room.near || x > wide * length(vec2f(room.wide, room.near)) || y > wide * length(vec2f(room.high, room.near))) { return; }

  var most = 0.0;
  var least = 1e9;
  let far = distance(middle, eye.at);
  let pen = eye.pixel * room.fine * LINES;
  let near_ = select(max(far - ball, 0.02 * far), 1.0, eye.parallel > 0.5) * pen;
  let far_ = select(far + ball, 1.0, eye.parallel > 0.5) * pen;
  for (var k = 0u; k < 9u; k++) {
    most = max(most, gaps[k] / near_);
    least = min(least, gaps[k] * 0.22 / far_);
  }
  if (most > LEAST && least < 2.0) {
    let c = atomicAdd(&heads.chosen, 1u);
    if (c < TILES) { chosen[c] = t; }
  }
  if (most * 0.5 > LEAST && t.x < 13u) {
    for (var k = 0u; k < 4u; k++) { push(vec4u(t.x + 1u, t.yz * 2u + vec2u(k & 1u, k >> 1u), 0u)); }
  }
}
