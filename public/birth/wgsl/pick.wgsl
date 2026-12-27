// Chooses the strokes that this picture needs.
struct Args { count: u32, many: atomic<u32>, first: u32, base: u32 };
@group(1) @binding(0) var<storage, read> tiles: array<Tile>;
@group(1) @binding(1) var<storage, read> clocks: array<vec4f>;                   // for each level and octave of radius: age, how many lives have passed, how long one is
@group(1) @binding(2) var skin: texture_2d<f32>;
@group(1) @binding(3) var wash: texture_2d<f32>;
@group(1) @binding(4) var depth: texture_2d<f32>;
@group(1) @binding(5) var<storage, read_write> strokes: array<Stroke>;
@group(1) @binding(6) var<storage, read_write> args: Args;

fn put(u: f32, phi: f32, len: f32, much: f32, level: u32, rnd: vec3f) {
  if (much <= 0.02) { return; }
  let tilt = S.eye.z / max(length(S.eye.xyz), 1e-6); let side = select(-1.0, 1.0, S.eye.z >= 0.0) * select(1.0, -1.0, rnd.x < 0.45 * smoothstep(0.35, 0.05, abs(tilt)) * smoothstep(1.5, 3.0, u));
  let lift = select(1.0, 1.0 + 0.8 * rnd.y, rnd.z < 0.25); let p = onSkin(skin, u, phi, side, lift);
  let c = clip(p); if (c.w <= 1e-6) { return; } let s = c.xy / c.w; let slack = 1.0 + 0.8 * whole(level) * exp(u) / (c.w * S.up.w); if (any(abs(s) > vec2f(slack * 1.2, slack * 1.2))) { return; }
  // how far apart the lines of this level lie here, as the eye sees them
  let to = p - S.eye.xyz; let far = length(to); let out = vec3f(cos(phi), sin(phi), 0.0); let v = to / far; let seen = max(length(out - v * dot(out, v)), 0.22);
  let apart = whole(level) / SLIM * exp(u) * seen / (far * S.up.w * 2.0 / S.size.y) / unit() / S.pen.x;
  let on = smoothstep(0.72, 1.0, apart) * (1.0 - smoothstep(1.44, 2.0, apart)); if (on <= 0.02) { return; }
  let uv = s * vec2f(0.5, -0.5) + 0.5; let light = textureSampleLevel(wash, lin, uv, 0.0).rgb * S.look.x; let lit = smoothstep(0.002, 0.02, dot(light, vec3f(0.2126, 0.7152, 0.0722))); if (lit <= 0.0) { return; } let D = textureSampleLevel(depth, lin, uv, 0.0).x; let th = textureSampleLevel(skin, pol3, vec2f(uOf(u), phi / TAU), 0.0);
  let slip = th.z * exp(u) / max(abs(v.z), 0.12); let there = 1.0 - smoothstep(1.2, 3.0, (far - D) / slip); if (there <= 0.02) { return; }
  let n = atomicAdd(&args.many, 1u); if (n >= MOST) { return; }
  strokes[n] = Stroke(u, phi, len, much * on * there * lit, side, lift, far, rnd.y);
}
@compute @workgroup_size(64) fn main(@builtin(workgroup_id) g: vec3u, @builtin(local_invocation_index) i: u32) {
  let t = tiles[g.x]; let around = 4u << t.level; let row = t.row * ROWS + i / COLS; let col = (t.col * COLS + i % COLS) % around; let long = whole(t.level);
  let key = vec3u(row, col, t.level * 7919u + 11u); let r0 = hash3(key);
  let u = S.volume.x + (f32(row) + 0.15 + 0.7 * r0.x) * long / SLIM; if (u > S.volume.y - 0.15) { return; }
  let stay = (f32(col) + 0.5 + 0.5 * f32(row % 2u)) * long;
  if (S.pen.w > 0.0) { put(u, stay + (r0.y - 0.5) * 0.3 * long, 1.3 * long, S.pen.w, t.level, r0); }
  if (S.pen.w < 1.0) {
    let k = u32(clamp(floor(u / 0.6931472) + 4.0, 0.0, 11.0)); let c = clocks[t.level * 12u + k]; let a = c.x + r0.z; let life = u32(c.y) + u32(floor(a)); let age = fract(a);
    let r1 = hash3(key + vec3u(life * 31u, life * 17u, 5u)); let phi = stay + (r1.x - 0.5) * long + TAU * exp(-1.5 * u) * (age - 0.5) * c.z;
    put(u + (r1.z - 0.5) * 0.6 * long / SLIM, phi, long * (0.7 + 0.8 * r1.y), (1.0 - S.pen.w) * sqrt(max(sin(PI * age), 0.0)), t.level, r1);
  }
}
