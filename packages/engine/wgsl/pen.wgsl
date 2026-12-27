// Where a pen would go over a surface. The lines lie on the thing, and stay there while the view moves.
//
// A line runs along all spots where the `rule` of the surface is the same number. On the screen the lines are about
// `APART` apart. When the view comes closer they draw apart, and a new one grows between every two. So their number never
// jumps, and none of them ever moves.

/// How far apart lines are, in 900ths of the height of the picture.
const APART = 5.0;

struct Ruled {
  /// How dark it has to be before there is ink here. Above 1 there never is.
  need: f32,
}

/// `s` is the rule at this spot, `grade` how much it changes from one pixel to the next, and `press` how hard the pen is
/// pressed here: 1 on average.
fn ruled(s: f32, grade: f32, sway: f32, press: f32) -> f32 {
  let apart = APART * room.fine;
  let level = log2(max(grade * apart, 1e-30));
  let whole = floor(level);
  let part = level - whole;
  let size = exp2(whole + 1.0);
  // how far away the nearest line is, and the nearest of those that lie between two
  let u = s / size + sway;
  let away = 0.5 - abs(fract(u) - 0.5);
  let other = 0.5 - away;
  let px = size / max(grade, 1e-30);
  // half as wide as this at full strength
  let wide = 0.25 * apart * press * (1.0 + part);
  return min(away * px / wide, other * px / max(wide * (1.0 - part), 1e-4));
}

/// A slant that lines take on level ground, where lines of one height would run apart.
const SLANTED = vec3f(0.9056, 0.3522, 0.2362);

/// `p` is the place on the thing in metres, `up` the way that is up there, `n` the way the face looks, all in the space of
/// the thing. `r`, `h` and `d` are the rule, the height and the slanted measure, with their change for each pixel.
fn pen(s: Surface, p: vec3f, level_: f32, r: vec4f, h: vec2f, d: vec2f, wide: f32) -> f32 {
  let grain = wide * APART * room.fine;
  let l = exp2(floor(log2(max(grain, 1e-30)))) * 24.0;
  // no line is quite straight, and none is quite even
  let sway = 0.13 * noise(p / l);
  let press = 1.0 + 0.5 * noise(p / (l * 1.9) + 5.0);
  if (s.hand == BARE) { return 2.0; }
  if (s.rule.x < 1e29) {
    let first = ruled(r.x, r.z, sway, press);
    let second = ruled(r.y, r.w, -sway, press);
    return min(first, (second + 0.95) / 1.7);
  }
  let by_height = ruled(h.x, h.y, sway, press);
  let slanted = ruled(d.x, d.y, -sway, press);
  // on level ground the slanted lines take over, and elsewhere they only cross the others in deep shade
  return min(by_height + 4.0 * level_, mix((slanted + 0.95) / 1.7, slanted / 0.75, level_));
}

/// Uneven patches in a wash. They stay on the thing, and are about as large on the screen from any distance.
fn blots(p: vec3f, wide: f32) -> f32 {
  let l = log2(max(wide * 180.0 * room.fine, 1e-30));
  let i = floor(l);
  return mix(noise(p / exp2(i)), noise(p / exp2(i + 1.0)), l - i);
}
