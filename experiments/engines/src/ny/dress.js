// How a wall is dressed: brick, brownstone, stone, iron, concrete or glass, with its windows. Written for the graphics chip in WGSL
// and in metres, so nothing is stored: a wall knows its length, its height, its sort and its own number, and the rest follows.
import { wgslFn } from 'three/tsl';

const shared = wgslFn(`
fn hash(p: vec2f) -> f32 { let q = fract(p * vec2f(0.1031, 0.1130)); let r = q + dot(q, q.yx + 33.33); return fract((r.x + r.y) * r.x); }
`);
const bandFn = wgslFn(`
// How much of a spot is covered by a row of bands: each step of 1 begins with one that is w wide. f is how wide the spot is.
fn band(x: f32, w: f32, f: f32) -> f32 {
  let a = x - f * 0.5; let b = x + f * 0.5;
  return clamp(((floor(b) * w + min(fract(b), w)) - (floor(a) * w + min(fract(a), w))) / f, 0.0, 1.0);
}`);
const paletteFn = wgslFn(`
fn paint(kind: f32, seed: f32) -> vec3f {
  let k = i32(kind); let s = fract(seed * 7.0); let t = fract(seed * 31.0);
  var c = vec3f(0.55, 0.49, 0.4);
  if (k == 1) { c = select(select(select(vec3f(0.47, 0.235, 0.165), vec3f(0.55, 0.31, 0.22), s > 0.35), vec3f(0.4, 0.2, 0.155), s > 0.62), vec3f(0.66, 0.53, 0.41), s > 0.84); }
  if (k == 2) { c = mix(vec3f(0.36, 0.245, 0.185), vec3f(0.45, 0.32, 0.25), s); }
  if (k == 3) { c = select(select(select(vec3f(0.74, 0.68, 0.58), vec3f(0.65, 0.56, 0.45), s > 0.3), vec3f(0.77, 0.74, 0.68), s > 0.55), vec3f(0.57, 0.43, 0.33), s > 0.82); }
  if (k == 4) { c = select(vec3f(0.79, 0.76, 0.69), vec3f(0.56, 0.6, 0.6), s > 0.6); }
  if (k == 5) { c = select(select(vec3f(0.52, 0.33, 0.25), vec3f(0.72, 0.68, 0.61), s > 0.45), vec3f(0.6, 0.47, 0.38), s > 0.78); }
  if (k == 6) { c = select(vec3f(0.15, 0.135, 0.12), vec3f(0.5, 0.51, 0.51), s > 0.55); }
  if (k == 7) { c = mix(vec3f(0.5, 0.55, 0.58), vec3f(0.68, 0.7, 0.71), s); }
  if (k == 8) { c = mix(vec3f(0.56, 0.54, 0.5), vec3f(0.66, 0.63, 0.58), s); }
  return pow(c * (0.93 + 0.14 * t), vec3f(2.2));
}`);
/** Colour and roughness of a wall at `p` (metres along it, metres up). `look` points to the eye: along the wall, up, and out of it. */
export const wallColour = wgslFn(`
fn wallColour(p: vec2f, size: vec2f, dp: vec2f, kind: f32, story: f32, seed: f32, look: vec3f, flags: f32) -> vec4f {
  let k = i32(kind); let base = paint(kind, seed);
  if (flags >= 16.0) { return vec4f(base * 0.8, 0.9); }
  var bay = 2.4; var wide = 1.05; var tall = 1.8; var sill = 0.8; var deep = 0.22;
  if (k == 2) { wide = 1.1; tall = 2.05; sill = 0.6; }
  if (k == 3) { bay = 2.5; wide = 1.35; tall = 1.95; sill = 0.8; deep = 0.3; }
  if (k == 4) { bay = 2.0; wide = 1.5; tall = story - 1.0; sill = 0.55; deep = 0.35; }
  if (k == 5) { bay = 3.4; wide = 2.1; tall = 1.5; sill = 0.95; deep = 0.12; }
  if (k == 6) { bay = 1.55; wide = 1.43; tall = story - 1.05; sill = 0.9; deep = 0.12; }
  if (k == 7) { bay = 1.6; wide = 1.55; tall = story - 0.42; sill = 0.4; deep = 0.03; }
  if (k == 8) { bay = 3.1; wide = 2.4; tall = 1.65; sill = 0.9; deep = 0.5; }
  let n = max(1.0, round(size.x / bay)); let step = size.x / n;
  if (size.x < 1.6) { return vec4f(base, 0.9); }
  wide = min(wide, step * 0.94); let ground = 1.2 + 0.35; // the wall starts below the street
  let e = vec2f(look.x, look.y) / max(look.z, 0.12) * deep;
  let q = vec2f(p.x / step - (0.5 - 0.5 * wide / step), (p.y - ground - sill) / story);
  let f = max(dp / vec2f(step, story), vec2f(1e-4)); let w = vec2f(wide / step, tall / story);
  let top = step_(size.y - 0.9 - p.y) * step_(p.y - ground - 0.1);
  let open = band(q.x, w.x, f.x) * band(q.y, w.y, f.y) * top; // the opening in the wall
  let back = q - e / vec2f(step, story); // where the look goes on to, as deep as the glass lies
  let glass = open * band(back.x, w.x, f.x) * band(back.y, w.y, f.y);
  let cell = floor(back) + vec2f(seed * 91.0, seed * 37.0); let h = hash(cell); let near = 1.0 - smoothstep(0.1, 0.5, dp.x);
  // glass: dark, some with a blind, and a frame across the middle when one stands close
  var pane = mix(vec3f(0.012, 0.017, 0.021), vec3f(0.05, 0.058, 0.06), h);
  if (k == 7) { pane = mix(vec3f(0.045, 0.085, 0.11), vec3f(0.075, 0.12, 0.14), fract(seed * 13.0)) * (0.8 + 0.4 * h); }
  if (k == 6) { pane = mix(vec3f(0.012, 0.016, 0.018), vec3f(0.03, 0.045, 0.045), fract(seed * 13.0)); }
  let y = fract(back.y) / w.y; let x = fract(back.x) / w.x;
  if (k != 7 && k != 6) {
    if (h > 0.62) { pane = mix(pane, vec3f(0.42, 0.39, 0.32), near * step_(y - (0.35 + 0.6 * hash(cell + 7.0)))) ; }
    let bar = max(1.0 - smoothstep(0.012, 0.03, abs(y - 0.5)), 1.0 - smoothstep(0.03, 0.05, min(x, 1.0 - x)));
    pane = mix(pane, vec3f(0.3, 0.28, 0.24), near * bar);
  }
  var wall = base * (0.94 + 0.12 * hash(floor(p / vec2f(0.6, 0.3)) ) * near + 0.0);
  wall *= mix(1.0, 0.86 + 0.28 * hash(floor(p * vec2f(0.31, 0.11)) + seed * 50.0), 0.35);
  if (k == 3 && size.y > 45.0) { // piers that run up, and darker plates between the windows
    let strip = band(q.x, w.x, f.x) * top; wall = mix(wall, base * 0.62, strip * 0.8);
  }
  if (k == 6) { let plate = band(q.x, w.x, f.x); wall = mix(wall, mix(pane, base * 0.5, 0.35), plate); }
  if (k <= 4) { // lintels and sills
    let l = band(q.x + 0.05, w.x + 0.1, f.x) * (band((p.y - ground - sill - tall) / story, 0.22 / story, f.y) + band((p.y - ground - sill + 0.14) / story, 0.14 / story, f.y));
    wall = mix(wall, select(base * 1.35 + 0.04, base * 0.8, k == 2), clamp(l, 0.0, 1.0) * top * 0.75);
  }
  let crown = step_(p.y - size.y + 1.15) * select(0.0, 1.0, (i32(flags) & 1) == 1); wall = mix(wall, select(base * 0.55, vec3f(0.09, 0.075, 0.06), k == 1 || k == 2), crown * 0.7);
  wall *= 0.72 + 0.28 * smoothstep(0.0, 7.0, p.y); // the street is darker
  let side = clamp(open - glass, 0.0, 1.0); // the cheek of the opening
  let c = wall * (1.0 - open) + base * 0.42 * side + pane * glass;
  return vec4f(c, mix(0.88, select(0.12, 0.06, k >= 6), glass));
}`, [shared, bandFn, paletteFn, wgslFn('fn step_(x: f32) -> f32 { return select(0.0, 1.0, x > 0.0); }')]);
/** Which part of a wall is there while it is being built: the frame of iron goes ahead of the wall. Nothing where it is less than 0. */
export const building = wgslFn(`
fn building(p: vec2f, size: vec2f, kind: f32, story: f32, done: f32) -> f32 {
  if (done >= 1.0) { return 1.0; }
  let wallTop = size.y * clamp(done * 1.4 - 0.4, 0.0, 1.0); if (p.y < wallTop) { return 1.0; }
  if (kind < 3.0) { return -1.0; }
  let step = size.x / max(1.0, round(size.x / 5.0)); let a = abs(fract(p.x / step + 0.5) - 0.5) * step; let b = abs(fract((p.y - 1.5) / story + 0.5) - 0.5) * story;
  return select(-1.0, 0.5, a < 0.22 || b < 0.24);
}`);
