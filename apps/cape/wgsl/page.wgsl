// The page, drawn in one go from flat plates. The plates know what is there, where lines can lie, and when the Sun
// reaches each dot. Here comes the light of this hour, and then the hand that draws: colour as washes, and ink that is
// laid where it is dark. The rules of the hand are in docs/standard.md.

struct View {
  middle: vec2f, step: f32, beat: f32,     // the middle of the view on the page in metres, and how many metres a pixel is wide
  size: vec2f, k: f32, page: f32,          // of the window; how many pixels a fine line is wide; how dark the paper is
  lamp: vec4f,                             // the way to the Sun, or at night to the Moon, and when in its day that is
  light: vec4f,                            // what it sends, and how far the eye has opened
  above: vec4f, front: vec4f, back: vec4f, // the light of the sky from above, from the side of the Sun and from the other
  sun: vec4f,                              // the way to the Sun itself, and the year
  wind: vec4f,                             // how large the strokes of the wind are, twice, and how much of each is seen
}
@group(0) @binding(0) var<uniform> V: View;
@group(0) @binding(1) var smooth_stop: sampler;
@group(0) @binding(2) var smooth_round: sampler;
@group(0) @binding(3) var colours: texture_2d_array<f32>;
@group(0) @binding(4) var reliefs: texture_2d_array<f32>;
@group(0) @binding(5) var times: texture_2d_array<f32>;
@group(0) @binding(6) var more_times: texture_2d_array<f32>;
@group(0) @binding(7) var changes: texture_2d_array<f32>;
@group(0) @binding(8) var rough: texture_2d<f32>;

const PAPER = vec3f(0.972, 0.948, 0.892);
const NIGHT = vec3f(0.032, 0.038, 0.070);
const INK = vec3f(0.070, 0.066, 0.135);
const CHALK = vec3f(1.0, 0.930, 0.780);
const UPWARD = vec3f(0.0, SLANT, RISE);
const TO_EYE = vec3f(0.0, -RISE, SLANT);
/// How many dots thicker a line grows from light to dark.
const GROWS = 1.93;
/// How long, in years, a thing is drawn: first as lines, then with its colour.
const DRAWING = 0.09;

/// Soft bumps from -1 to 1, one to each 1 of `p`, read from a small picture that repeats after 32.
fn soft(p: vec2f) -> vec4f { return textureSampleLevel(rough, smooth_round, p / 32.0, 0.0) * 2.0 - 1.0; }

struct Square {
  @location(0) at: vec4f,                  // its west and north edge on the page, its width and its height, in metres
  @location(1) from_: vec4f,               // which part of the plate is shown, in dots
  @location(2) which: vec4u,               // the plate, where its other times are, and the same for the plate before it
  @location(3) more: vec4f,                // how much of it is here, the years between which it changes, and whether it does
}
struct Shown { @builtin(position) clip: vec4f, @location(0) q: vec2f, @location(1) dot_: vec2f, @location(2) @interpolate(flat) which: vec4u, @location(3) @interpolate(flat) more: vec4f, @location(4) @interpolate(flat) grown: f32 }

@vertex fn square(@builtin(vertex_index) i: u32, s: Square) -> Shown {
  let c = vec2f(f32(i & 1u), f32(i >> 1u)); let q = s.at.xy + vec2f(c.x, -c.y) * s.at.zw; let to = (q - V.middle) / V.step / V.size * 2.0;
  return Shown(vec4f(to, 0.0, 1.0), q, mix(s.from_.xy, s.from_.zw, c), s.which, s.more, s.at.z / (s.from_.z - s.from_.x) / V.step);
}

/// Whether the light has come and not yet gone. The Sun is not a point, so it comes and goes over some minutes.
fn between(a: vec4f, b: vec4f) -> vec4f { let u = V.lamp.w; return min(clamp((u - a) * 170.0 + 0.5, vec4f(0.0), vec4f(1.0)), clamp((b - u) * 170.0 + 0.5, vec4f(0.0), vec4f(1.0))); }
fn reached(uv: vec2f, plate: u32, other: u32, building: bool) -> f32 {
  var l = max(between(textureGather(0, times, smooth_stop, uv, plate), textureGather(1, times, smooth_stop, uv, plate)), between(textureGather(2, times, smooth_stop, uv, plate), textureGather(3, times, smooth_stop, uv, plate)));
  if (building) { l = max(l, max(between(textureGather(0, more_times, smooth_stop, uv, other), textureGather(1, more_times, smooth_stop, uv, other)), between(textureGather(2, more_times, smooth_stop, uv, other), textureGather(3, more_times, smooth_stop, uv, other)))); }
  let f = fract(uv * FULL - 0.5); let up = mix(l.w, l.z, f.x); let low = mix(l.x, l.y, f.x); return clamp((mix(up, low, f.y) - 0.5) * 1.5 + 0.5, 0.0, 1.0);
}

fn sky(n: vec3f) -> vec3f {
  let mu = V.sun.z; let level = V.sun.xy / max(length(V.sun.xy), 1e-4); let u = n.z; let s = dot(n.xy, level); let rest = max(0.0, 1.0 - u * u - s * s); let below = vec3f(0.07, 0.075, 0.08) * V.above.rgb;
  return select(V.back.rgb, V.front.rgb, s > 0.0) * s * s + 0.5 * (V.front.rgb + V.back.rgb) * rest + 0.5 * below * (1.0 - u * u) + select(below, V.above.rgb, u > 0.0) * u * u;
}
fn washes(t: f32, many: f32) -> f32 { let f = t * many; let i = floor(f); return (i + smoothstep(0.30, 0.70, f - i)) / many; }

/// Lines where `s` is whole, for what is worked out here and not on the plates: the water.
fn ruled(s: f32, grade: f32, much: f32, p: vec2f, apart: f32) -> f32 {
  let wide_ = apart * V.k; let level = log2(max(grade * wide_, 1e-9)); let whole = floor(level); let part = level - whole; let size_ = exp2(whole + 1.0);
  let sway = soft(p / (size_ * 9.0)).x; let press = 1.0 + 0.55 * soft(p / (size_ * 17.0) + 5.0).y; let u = s / size_ + 0.16 * sway; let g = grade / size_;
  let away = 0.5 - abs(fract(u) - 0.5); let other = 0.5 - abs(fract(u + 0.5) - 0.5); let wide = much * press * 0.25 * (1.0 + part) * wide_; let least = 0.55 * V.k;
  let one = clamp(max(wide, least * 0.5) + 0.5 - away / g, 0.0, 1.0) * clamp(wide / (least * 0.5), 0.0, 1.0); let thin_ = wide * (1.0 - part);
  return max(one, clamp(max(thin_, least * 0.5) + 0.5 - other / g, 0.0, 1.0) * clamp(thin_ / (least * 0.5), 0.0, 1.0));
}

struct Known { colour: vec3f, open: f32, kind: i32, n: vec3f, ink: f32, rim: f32, lit: f32 }
fn know(dot_: vec2f, plate: u32, other: u32, building: bool) -> Known {
  let uv = dot_ / FULL; let c = textureSampleLevel(colours, smooth_stop, uv, plate, 0.0); let r = textureSampleLevel(reliefs, smooth_stop, uv, plate, 0.0);
  let kind = i32(textureLoad(colours, clamp(vec2i(dot_), vec2i(0), vec2i(FULL) - 1), plate, 0).a * 255.0 + 0.5) & 3; var xy = r.xy * 2.0 - 1.0;
  if (kind < 2) {
    // small stones and dust are not drawn one by one, or low light would turn level ground into leather
    var about = vec2f(0.0); for (var i = 0; i < 6; i++) { let a = f32(i) * 1.0472 + 0.3; about += textureSampleLevel(reliefs, smooth_stop, clamp((dot_ + vec2f(cos(a), sin(a)) * (3.0 + 2.5 * f32(i & 1))) / FULL, vec2f(0.0), vec2f(1.0)), plate, 0.0).xy; }
    let mean = about / 3.0 - 1.0; let level = eased(0.60, 0.80, mean.y * RISE + SLANT * sqrt(max(0.0, 1.0 - dot(mean, mean)))); xy = mix(xy, mean, level * select(eased(0.55, 0.25, distance(xy, mean)) * 0.85, 0.9, kind == 1));
  }
  return Known(c.rgb, c.a, kind, vec3f(xy.x, 0.0, 0.0) + UPWARD * xy.y + TO_EYE * sqrt(max(0.0, 1.0 - dot(xy, xy))), r.z, r.w, reached(uv, plate, other, building));
}

@fragment fn draw(v: Shown) -> @location(0) vec4f {
  let q_ = v.clip.xy / V.k; let grown = v.grown; let k = V.k;
  var a = know(v.dot_, v.which.x, v.which.y, v.more.w > 0.5); var made = 1.0;
  if (v.more.w > 1.5) {
    // each dot changes once between two plates, in a year of its own. Until then the plate before is shown
    let c = textureLoad(changes, clamp(vec2i(v.dot_), vec2i(0), vec2i(FULL) - 1), v.which.y, 0).r * 255.0; let year = V.sun.w; let part = clamp((year - v.more.y) / (v.more.z - v.more.y), 0.0, 1.0);
    let b = know(v.dot_, v.which.z, v.which.w, true);
    if (c > 254.5) { a.lit = mix(b.lit, a.lit, part); a.open = mix(b.open, a.open, part); a.colour = mix(b.colour, a.colour, part); }
    else { let since = year - (v.more.y + c / 254.0 * (v.more.z - v.more.y)); if (since < 0.0) { let lit = mix(b.lit, a.lit, part); a = b; a.lit = lit; } else { made = min(since / DRAWING, 1.0); a.lit = mix(b.lit, a.lit, part); } }
  }
  let slope = fwidth(a.ink); let sea = a.kind == 3; let plant = a.kind == 2; let world = at_sea(v.q); let on = v.q / V.step / k;

  // the light of this hour
  let nl = dot(a.n, V.lamp.xyz); let hollow = vec3f(0.30) * (V.light.rgb * max(V.lamp.z, 0.0) + V.above.rgb) * (1.0 - a.open) * 0.30;
  var light = a.colour * (V.light.rgb * a.lit * max(nl, 0.0) + sky(a.n) * a.open * mix(1.0, a.open, 0.5) + hollow); if (plant) { light += a.colour * V.light.rgb * a.lit * max(-nl, 0.0) * 0.7; }
  if (sea) { light += V.above.rgb * 0.030; }
  let c = agx(light * V.light.w); let tone = dot(c, vec3f(0.2126, 0.7152, 0.0722));

  // night takes the dark places first and the bright ones last
  let page = clamp(V.page * 1.9 - 0.9 * eased(0.05, 0.7, tone) * step(0.001, 1.0 - V.page), 0.0, 1.0);
  let level = log2(V.step); let l0 = exp2(floor(level)); let blot = mix(soft(v.q / (l0 * 300.0)).z, soft(v.q / (l0 * 600.0)).z, fract(level)); let tooth = soft(q_ * 0.42).w;
  var step_ = mix(tone, washes(clamp(tone + 0.045 * blot, 0.0, 1.0), 5.0), 0.65);
  var hue = max(mix(vec3f(1.0), c / max(tone, 0.02), select(1.30, 0.92, sea)), vec3f(0.0)) * select(vec3f(1.0), vec3f(0.90, 1.06, 0.96), sea);
  let much = mix(0.80 * eased(0.70, 0.06, tone), eased(0.02, 0.75, tone), page); var line_ = 0.0; var light_line = 0.0; var laid = 1.0;
  if (sea) {
    // the water is ruled across the wind, and the rows ride on the waves. Along the shore lines run in, as on an old chart
    let d = vec2f(0.2425, 0.9701); let wob = 1.6 * soft(world * 0.012 + 7.0).x + 0.35 * soft(world * 0.08 + vec2f(0.0, V.beat * 0.125)).y; let grade = length(vec2f(d.x, d.y / SLANT)) * V.step;
    let far = V.step * 2800.0; let stretch = max(far * 0.004, 0.2); let broken = eased(-0.30, 0.10, soft(vec2f(dot(world, vec2f(1.0, -0.25)) * 0.02, dot(world, vec2f(0.25, 1.0)) * 0.2) / stretch + vec2f(V.beat * 0.0625, 0.0)).z + much - 0.35);
    line_ = ruled(dot(world, d) + wob * 3.0 + V.beat * 0.25, grade, much * 0.8 + 0.05, world, 5.5) * broken;
    let s = a.ink * 6.9 - 1.52; let deep = exp2(s) - 0.35;
    if (deep < 30.0) {
      let u = s * 1.5 + 0.5 * soft(world / 14.0).x + V.beat * 0.125; let g = max(slope * 10.35, 1e-6); let gap = eased(-0.42, -0.10, soft(world / 5.0 + 3.0).y + 0.25 * soft(world / 1.7).z);
      light_line = clamp(k * mix(1.5, 0.5, eased(0.0, 14.0, deep)) + 0.5 - (0.5 - abs(fract(u) - 0.5)) / g, 0.0, 1.0) * eased(18.0, 4.0, deep) * eased(0.22, 0.09, g / k) * gap;
    }
  } else if (plant) {
    let beside = (a.ink - 0.5) * 2.0; let t = V.beat * 6.2831853 / 16.0; let bent = soft(world / 46.0).x; let w = dot(world, vec2f(-0.259, -0.966));
    let blow = sin(w * 0.10134 - t * 2.0 + 3.2 * bent) * (0.55 + 0.45 * sin(w * 0.27318 - t * 5.0 + 5.0 * bent + world.x * 0.05)) * eased(0.40, 0.09, V.step);
    line_ = mix(eased(-0.10, -0.34, beside) * 0.9, eased(0.10, 0.40, beside) * 0.8, page); light_line = eased(0.16, 0.42, beside + 0.10 * blow) * 0.55 * (1.0 - page);
    step_ = washes(clamp(tone * (1.0 + 0.10 * blow) + 0.06 * blot, 0.0, 1.0), 6.0);
  } else {
    // level ground in the light is left bare. In the shade it is hatched
    let bare = select(0.0, eased(0.86, 0.97, a.n.z) * a.lit * (1.0 - page), a.kind == 0);
    let wide = much * GROWS * grown * (1.0 - 0.85 * bare); let least = 0.275 * k; line_ = clamp(max(wide, least) + 0.5 - a.ink * 1.2 * GROWS * grown, 0.0, 1.0) * clamp(wide / least, 0.0, 1.0);
    if (made < 1.0) { let turn_in = 0.5 + 0.5 * soft(v.q / (V.step * 120.0)).y; laid = eased(0.0, 0.10, made * 1.5 - 0.42 - turn_in); line_ *= mix(eased(0.0, 0.10, made * 1.8 - turn_in * 0.8), 1.0, laid); }
  }
  let rim = a.rim * mix(eased(0.0, 0.3, made), 1.0, laid); line_ = max(line_, rim * mix(1.0, 0.75, page));

  hue = mix(vec3f(1.0), hue, laid); step_ = mix(select(0.92, 0.10, page > 0.5), step_, laid);
  // by day: washes of colour on paper, bare where the light is strongest
  let lit = eased(0.55, 0.95, tone); let depth_ = mix(0.40, 1.0, eased(0.0, 0.86, step_)); let cool = mix(vec3f(0.74, 0.80, 1.10), vec3f(1.02, 0.995, 0.95), eased(0.15, 0.60, step_));
  let strength = (0.92 + 0.16 * blot) * mix(1.0, 0.55, lit); var day = PAPER * mix(vec3f(1.0), hue, clamp(strength, 0.0, 1.1)) * depth_ * cool + 0.016 * tooth;
  day = mix(day, mix(INK, INK * 0.6 + 0.16 * hue * vec3f(0.9, 0.55, 0.45), 0.55), clamp(line_, 0.0, 1.0) * 0.94);
  day = mix(day, PAPER * select(vec3f(1.0), mix(vec3f(1.0), hue, 0.45) * (0.45 + 0.6 * tone), plant), clamp(light_line, 0.0, 1.0) * 0.85);
  // on the dark page: bright lines, cooler by moonlight
  let shine = clamp(hue, vec3f(0.0), vec3f(2.2)); var night = NIGHT + shine * step_ * vec3f(0.58, 0.58, 0.62) + 0.006 * tooth; let chalk = mix(CHALK, vec3f(0.80, 0.90, 1.06), 0.75 * V.page);
  night = mix(night, mix(chalk, shine, 0.45) * (0.42 + tone), clamp(line_, 0.0, 1.0) * 0.9 * eased(0.0, 0.10, tone + 0.03)); night = mix(night, chalk * (0.35 + tone), clamp(light_line, 0.0, 1.0) * 0.8);
  return vec4f(mix(day, night, page), 1.0) * v.more.x;
}
