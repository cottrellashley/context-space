// Chooses the strokes and draws them. A stroke is the way that a bit of stuff takes in a while. The light where it runs
// decides how hard the pen is pressed.

struct Stroke { at: vec2f, after: f32, long: f32, chance: vec3f, much: f32, level: u32, index: u32, free: f32, spare: f32 }
struct Heads { start: u32, tail: u32, chosen: u32, strokes: atomic<u32> }
@group(1) @binding(0) var<storage, read> chosen: array<vec4u>;
@group(1) @binding(1) var<storage, read_write> heads: Heads;
@group(1) @binding(2) var<storage, read_write> strokes: array<Stroke>;
@group(1) @binding(3) var<storage, read> clocks: array<vec4f>;
@group(1) @binding(4) var seen_light: texture_2d<f32>;
@group(1) @binding(5) var seen_depth: texture_2d<f32>;

const APART: f32 = 3.4;
const TRAVEL: f32 = 3.0;

fn on_page(p: vec3f) -> vec3f {
  let d = p - eye.at;
  let w = dot(d, raw[10].xyz);
  let tx = raw[8].xyz / dot(raw[8].xyz, raw[8].xyz);
  let ty = raw[9].xyz / dot(raw[9].xyz, raw[9].xyz);
  return vec3f(dot(d, tx), dot(d, ty), w);
}

fn put(bit: Bit, after: f32, long: f32, much: f32) {
  if (much <= 0.02) { return; }
  let way = path(bit, after);
  let c = on_page(way.at);
  if (c.z <= 0.0 || way.here <= 0.02) { return; }
  let s = c.xy / c.z;
  let ends = on_page(path(bit, after + long * 0.5).at) - on_page(path(bit, after - long * 0.5).at);
  if (any(abs(s) > 1.1 + abs(ends.xy) / c.z)) { return; }
  // how far apart lines of this size lie here, as the eye sees them
  var beside = bit;
  let step = 1.0 / (SHEET.x * f32(1u << bit.level));
  beside.at.x += select(step, -step, bit.at.x > 0.5);
  let far = distance(way.at, eye.at);
  let v = (way.at - eye.at) / far;
  let across = path(beside, after).at - way.at;
  let gap = max(length(across - v * dot(across, v)), 0.22 * length(across));
  let apart = gap / (far * eye.pixel * raw[10].w * APART);
  let on = smoothstep(0.72, 1.0, apart) * (1.0 - smoothstep(1.44, 2.0, apart));
  if (on <= 0.02) { return; }
  let uv = clamp(s * vec2f(0.5, -0.5) + 0.5, vec2f(0.0), vec2f(1.0));
  let light = grey(toned(textureSampleLevel(seen_light, stops, uv, 0.0).rgb));
  let lit = smoothstep(0.002, 0.02, light);
  let back = textureSampleLevel(seen_depth, stops, uv, 0.0).y;
  let there = 1.0 - smoothstep(1.0, 1.03, far / back);
  let all = much * on * lit * there * way.here;
  if (all <= 0.02) { return; }
  let i = atomicAdd(&heads.strokes, 1u);
  if (i >= MOST_STROKES) { return; }
  strokes[i] = Stroke(bit.at, after, long, bit.chance, all, bit.level, bit.index, 1.0, 0.0);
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

// ---- drawing ----
@group(1) @binding(0) var<storage, read> drawn: array<Stroke>;
@group(1) @binding(1) var page_light: texture_2d<f32>;
struct V {
  @builtin(position) at: vec4f,
  @location(0) @interpolate(linear) across: f32,
  @location(1) @interpolate(linear) half: f32,
  @location(2) @interpolate(linear) colour: vec3f,
}
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) n: u32) -> V {
  begin();
  let s = drawn[n];
  let k = f32(i >> 1u) / 14.0;
  let e = select(-1.0, 1.0, (i & 1u) == 1u);
  let bit = Bit(s.index, s.at, s.level, s.chance);
  let when = s.after + (k - 0.5) * s.long;
  let p = on_page(path(bit, when).at);
  let q = on_page(path(bit, when + s.long / 28.0).at);
  if (p.z <= 0.0 || q.z <= 0.0) { return V(vec4f(2.0, 2.0, 2.0, 1.0), 0.0, 0.0, vec3f(0.0)); }
  let half = vec2f(raw[8].w, raw[9].w) * 0.5;
  let a = p.xy / p.z;
  let along = (q.xy / q.z - a) * half;
  let dir = along / max(length(along), 1e-6);
  let c = toned(textureSampleLevel(page_light, stops, a * vec2f(0.5, -0.5) + 0.5, 0.0).rgb);
  let t = lifted(grey(c));
  let press = smoothstep(0.03, 0.85, t);
  let wide = mix(0.5, 3.6, pow(press, 1.15)) * raw[10].w * pow(max(sin(PI * k), 0.0), 0.6) * s.much
    * (0.7 + 0.6 * s.chance.y) * smoothstep(0.015, 0.06, t);
  let r = wide * 0.5 + 0.8;
  let at = a + vec2f(-dir.y, dir.x) * e * r / half;
  let warm = smoothstep(0.46, 0.68, c.r / max(c.r + c.b, 0.01));
  let hue = mix(vec3f(0.62, 0.86, 1.0), vec3f(1.0, 0.66, 0.34), warm);
  return V(vec4f(at, 0.0, 1.0), e * r, wide * 0.5,
    mix(hue, vec3f(1.0, 0.97, 0.90), 0.10 + 0.65 * press) * (0.50 + 0.52 * press));
}
@fragment fn fs(v: V) -> @location(0) vec4f {
  let a = clamp(v.half + 0.5 - abs(v.across), 0.0, 1.0) * min(v.half * 2.0, 1.0);
  return vec4f(v.colour * a, a);
}
