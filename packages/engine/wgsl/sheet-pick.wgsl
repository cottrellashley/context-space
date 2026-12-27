// Chooses the strokes. A stroke is the way that a bit of stuff takes in a while, and it comes and goes in its own time.
@group(3) @binding(2) var<storage, read> chosen: array<vec4u>;
@group(3) @binding(3) var<storage, read_write> heads: Heads;
@group(3) @binding(4) var<storage, read_write> strokes: array<Stroke>;
@group(3) @binding(5) var<storage, read> clocks: array<vec4f>;

fn put(bit: Bit, after: f32, long: f32, much: f32) {
  if (much <= 0.02) { return; }
  let way = path(bit, after);
  let c = on_screen(way.at);
  if (c.w <= 0.0 || way.here <= 0.02) { return; }
  let s = c.xy / c.w;
  let ends = on_screen(path(bit, after + long * 0.5).at) - on_screen(path(bit, after - long * 0.5).at);
  if (any(abs(s) > 1.1 + abs(ends.xy) / c.w)) { return; }
  // how far apart lines of this size lie here, as the eye sees them
  var beside = bit;
  let step_ = 1.0 / (SHEET.x * f32(1u << bit.level));
  beside.at.x += select(step_, -step_, bit.at.x > 0.5);
  let v = to_eye(way.at);
  let across = path(beside, after).at - way.at;
  let gap = max(length(across - v * dot(across, v)), 0.22 * length(across));
  let apart = gap / (pixel_at(way.at) * room.fine * LINES);
  let on = smoothstep(0.72, 1.0, apart) * (1.0 - smoothstep(1.44, 2.0, apart));
  if (on <= 0.02) { return; }
  let light = grey(drawn_together(light_of(way, s)));
  let there = smoothstep(BACK * 0.8, BACK, through_gas(way.at, s));
  let all = much * on * smoothstep(0.002, 0.02, light) * there * way.here;
  if (all <= 0.02) { return; }
  let i = atomicAdd(&heads.strokes, 1u);
  if (i >= STROKES) { return; }
  strokes[i] = Stroke(bit.at, after, long, bit.chance, all, bit.level, bit.index, vec2f(0.0));
}

@compute @workgroup_size(64) fn pick(@builtin(workgroup_id) g: vec3u, @builtin(local_invocation_index) i: u32) {
  begin();
  let t = chosen[g.x];
  let cell = 1.0 / (SHEET * f32(1u << t.x));
  let row = t.y * 16u + i / 4u;
  let col = t.z * 4u + i % 4u;
  let own = random_of(row * 65599u + col, t.x * 31u + 7u);
  let rest = vec2f(f32(row) + 0.15 + 0.7 * own.x, f32(col) + 0.5 + 0.5 * f32(row % 2u)) * cell;
  if (rest.x >= 1.0) { return; }
  let index = row * 65536u + col;
  var bit = Bit(index, rest, t.x, own);
  let years = stay(bit);
  let clock = clocks[u32(clamp(floor(log2(years)) + 24.0, 0.0, 48.0))];
  let long = years / TRAVEL;
  // while lives are too short to be followed, strokes stand still. They show the ring that the stuff would sweep
  if (clock.z > 0.0) {
    bit.at.y = rest.y + (own.y - 0.5) * 0.3 * cell.y;
    put(bit, 0.0, long * 1.3, clock.z);
  }
  if (clock.z < 1.0) {
    let age = clock.x + own.z;
    let life = u32(clock.y) + u32(age);
    let new_ = random_of(index + life * 7919u, t.x * 31u + 11u);
    let lasts = exp2(floor(log2(years)));
    bit = Bit(index, rest + vec2f((new_.z - 0.5) * 0.6, new_.x - 0.5) * cell, t.x, new_);
    put(bit, (fract(age) - 0.5) * lasts, long * (0.7 + 0.8 * new_.y), (1.0 - clock.z) * sqrt(sin(PI * fract(age))));
  }
}
