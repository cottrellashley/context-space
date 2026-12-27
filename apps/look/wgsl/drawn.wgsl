// The hand that draws the world. By day it is ink and colour on paper. At night and in space it is the other way round:
// bright lines on a dark page.
//
// Three rules make it one hand:
// 1. Light is worked out first, as it is in nature. It says where the shade falls and what colour things have.
// 2. Colour is laid as a wash, in a few flat steps. Paper that is left bare is the light.
// 3. Lines lie on the things themselves and run the way the things run: round a column, along a bed of rock, with the
//    wind on the water. By day a line is thicker where it is darker, and on the dark page where it is brighter.
//
// And one rule for movement: only what moves in the world moves on the page. Water runs to the shore, gusts run over the
// grass, and a stone that is set is drawn first as lines and then filled with its colour. Still stone stays still.

@group(1) @binding(0) var seen: texture_2d<f32>;
@group(1) @binding(1) var g_normal: texture_2d<f32>;
@group(1) @binding(2) var g_more: texture_2d<f32>;
@group(1) @binding(3) var g_depth: texture_depth_2d;
@group(1) @binding(4) var g_ground: texture_depth_2d;
@group(1) @binding(5) var cloud_far: texture_2d<f32>;       // how far away the clouds are, as a power of 2, and what they let through

const PAPER = vec3f(0.972, 0.948, 0.892);
const NIGHT = vec3f(0.032, 0.038, 0.070);
const INK = vec3f(0.070, 0.066, 0.135);
const CHALK = vec3f(1.0, 0.930, 0.780);

fn at_most(px: vec2i) -> vec2i { return clamp(px, vec2i(0), vec2i(F.size) - 1); }
fn depth_at(px: vec2i) -> f32 { return textureLoad(g_depth, at_most(px), 0); }
fn is_sea(px: vec2i) -> bool { let c = at_most(px); return textureLoad(g_depth, c, 0) > textureLoad(g_ground, c, 0); }

/// How many pixels a fine line is wide. The page is the same whatever the size of the window.
fn fine() -> f32 { return max(F.size.y / 1050.0, 1.0); }

/// Lines where `s` is whole. `grade` is how much it changes from one pixel to the next, `much` how much of the page they
/// cover, and `p` where on the thing the pixel is. No line is quite straight or quite even.
fn ruled(s: f32, grade: f32, much: f32, p: vec3f, apart: f32) -> f32 {
  if (much <= 0.01) { return 0.0; }
  let wide_ = apart * fine(); let level = log2(max(grade * wide_, 1e-9)); let whole = floor(level); let part = level - whole; let size_ = exp2(whole + 1.0);
  let sway = noise(p / (size_ * 9.0)); let press = 1.0 + 0.55 * noise(p / (size_ * 17.0) + 5.0);
  // every second line fades while the lines draw closer together, so their number never jumps
  let u = s / size_ + 0.16 * sway; let g = max(grade / size_, 1e-9);
  let away = 0.5 - abs(fract(u) - 0.5); let other = 0.5 - abs(fract(u + 0.5) - 0.5);
  let wide = much * press * 0.5 * mix(1.0, 2.0, part) * wide_ * 0.5; let least = 0.55 * fine();
  let one = clamp(max(wide, least * 0.5) + 0.5 - away / g, 0.0, 1.0) * clamp(wide / (least * 0.5), 0.0, 1.0);
  let thin_ = wide * (1.0 - part); let two = clamp(max(thin_, least * 0.5) + 0.5 - other / g, 0.0, 1.0) * clamp(thin_ / (least * 0.5), 0.0, 1.0);
  return max(one, two);
}

/// Uneven patches that stay on the thing they lie on, and are about as large on the page whatever the distance.
fn patchy(p: vec3f, far: f32) -> f32 { let l = log2(max(far * 0.11, 1e-3)); let i = floor(l); return mix(noise(p / exp2(i)), noise(p / exp2(i + 1.0)), l - i); }

/// Lines that lie along the shore, as on an old chart, and run in with the water. `deep` is the depth in metres.
fn shore_lines(p: vec3f, far: f32, ax: vec3f, ay: vec3f) -> f32 {
  let step = max(length(ax), length(ay)); let soft = step * 2.0 + 2.5; let deep = -ground_height(unlay(p), soft); if (deep > 40.0) { return 0.0; }
  let dx = -ground_height(unlay(p + ax * 2.0), soft) - deep; let dy = -ground_height(unlay(p + ay * 2.0), soft) - deep;
  let s = log2(max(deep, 0.02) + 0.35); let grade = length(vec2f(dx, dy)) * 0.5 * 1.4427 / (max(deep, 0.02) + 0.35);
  let u = s * 1.5 + 0.5 * noise(p / 14.0) + F.beat * 0.125; let g = max(grade * 1.5, 1e-7); let away = 0.5 - abs(fract(u) - 0.5);
  let wide = fine() * mix(1.5, 0.5, eased(0.0, 14.0, deep)); let gap = eased(-0.42, -0.10, noise(p / 5.0 + 3.0) + 0.25 * noise(p / 1.7));
  return clamp(wide + 0.5 - away / g, 0.0, 1.0) * eased(18.0, 4.0, deep) * eased(0.22, 0.09, g / fine()) * gap;
}

fn cloud_open(uv: vec2f) -> f32 { return textureSampleLevel(cloud_far, smooth_stop, uv, 0.0).g; }

/// A smooth run of tones, laid as a few flat washes with soft edges.
fn washes(t: f32, many: f32) -> f32 { let f = t * many; let i = floor(f); return (i + smoothstep(0.30, 0.70, f - i)) / many; }

@fragment fn drawn(v: Full) -> @location(0) vec4f {
  let px = vec2i(v.at.xy); let z = depth_at(px); let toward = way(v.uv); let sea = is_sea(px); let k = fine(); let q_ = v.at.xy / k;
  let up_here = normalize(vec3f(F.eye.xy, F.eye.z + F.globe)); let lofty = above_sea(F.eye);
  // how dark the page is
  let night_ = eased(-0.045, -0.135, dot(up_here, F.sun)); let space = eased(12000.0, 160000.0, lofty);

  let rel = select(toward * 1e7, spot_at(v.uv, max(z, 1e-12)), z > 0.0); let far = length(rel); let p = rel + F.eye; let is_sky = z <= 0.0;
  let drift = textureSampleLevel(cloud_far, smooth_stop, v.uv, 0.0); let cloud_way = exp2(textureLoad(cloud_far, vec2i(min(v.uv, vec2f(0.9999)) * vec2f(textureDimensions(cloud_far))), 0).r); let cloud = select(1.0 - drift.g, 0.0, cloud_way > far);

  // colour as nature has it, a little blurred
  var sum = vec3f(0.0); for (var i = 0; i < 4; i++) { let d = vec2f(f32(i & 1) - 0.5, f32(i >> 1) - 0.5) / F.size * k; sum += min(textureSampleLevel(seen, smooth_stop, v.uv + d * 1.9, 0.0).rgb, vec3f(4.0)) / 4.0; }
  let lens_ = exp2(F.exposure + 0.8); let c = agx(sum * lens_); let tone = dot(c, vec3f(0.2126, 0.7152, 0.0722));
  // night does not fall everywhere at once: it takes the dark places first and the bright sky last
  let page = clamp(max(night_, space) * 1.9 - 0.9 * eased(0.05, 0.7, tone) * step(0.001, 1.0 - max(night_, space)), 0.0, 1.0);
  let tooth = noise(vec3f(q_ * 0.42, 1.0)); let blot = select(patchy(p, far), noise(toward * 9.0), is_sky);
  var step_ = mix(tone, washes(clamp(tone + 0.045 * blot, 0.0, 1.0), 5.0), select(0.65, 0.30, is_sky));
  var hue = max(mix(vec3f(1.0), c / max(tone, 0.02), select(select(1.30, 0.92, sea), 1.05, is_sky)), vec3f(0.0)) * select(vec3f(1.0), mix(vec3f(0.90, 1.06, 0.96), vec3f(1.0), cloud), sea);

  var line_ = 0.0; var light_line = 0.0; var fill = 1.0; var laid = 1.0; var leafy = false; var air = 1.0; let dark = 0.80 * eased(0.70, 0.06, tone); let bright = eased(0.02, 0.75, tone); let much = mix(dark, bright, page);
  if (is_sky) {
    let e = asin(clamp(toward.z, -1.0, 1.0)); line_ = 0.6 * ruled(e + 0.012 * noise(toward * 5.0), F.pixel, eased(0.05, 0.75, e) * 0.20 * (1.0 - page), toward, 7.0);
  } else {
    let up = normalize(vec3f(p.xy, p.z + F.globe)); let wide = eased(20000.0, 90000.0, lofty);
    var n = normalize(textureLoad(g_normal, px, 0).xyz); if (sea) { n = up; }
    air = mix(exp(-far / (52000.0 + 9.0 * max(lofty - 1000.0, 0.0))), 1.0, wide); let kind = textureLoad(g_more, px, 0).a; let stone = kind > 0.5 && !sea; let plant = kind > 0.2 && kind < 0.4 && !sea; let made = select(1.0, clamp((kind - 0.55) / 0.445, 0.0, 1.0), stone); let round_ = normalize(mix(n, up, wide));
    // how far apart two neighbouring pixels lie on this face
    let wx = way(v.uv + vec2f(1.0 / F.size.x, 0.0)); let wy = way(v.uv + vec2f(0.0, 1.0 / F.size.y));
    let ax = wx * (dot(rel, round_) / min(dot(wx, round_), -0.02)) - rel; let ay = wy * (dot(rel, round_) / min(dot(wy, round_), -0.02)) - rel;
    // seen from space, all lines run round the globe from west to east, and rise over the clouds
    let axis = vec3f(0.0, cos(MIDDLE.y), sin(MIDDLE.y)); var heap = 0.0; if (wide > 0.0) { for (var i = 0; i < 12; i++) { let a = f32(i) * 2.39996; heap += (1.0 - cloud_open(v.uv + vec2f(cos(a), sin(a)) * sqrt(f32(i) + 0.5) * 3.2 * k / F.size)) / 12.0; } }
    let turns = ruled(dot(p, axis) + heap * 190000.0, length(vec2f(dot(ax, axis), dot(ay, axis))), much * 0.9, p, 6.0) * wide;
    let high = select(p.z, above_sea(p), far > 3000.0);
    if (wide >= 1.0) { line_ = turns; }
    else if (sea) {
      // the water is ruled across the wind, and the rows ride on the waves
      let d = normalize(vec3f(0.25, 1.0, 0.0)); let wob = 1.6 * noise(vec3f(p.xy * 0.012, 0.5)) + 0.35 * noise(vec3f(p.xy * 0.08, F.beat * 0.125));
      let rows = ruled(dot(p, d) + wob * 3.0 + F.beat * 0.25, length(vec2f(dot(ax, d), dot(ay, d))), much * 0.8 + 0.05, p, 5.5);
      let stretch = max(far * 0.004, 0.2); let broken = eased(-0.30, 0.10, noise(vec3f(dot(p.xy, vec2f(1.0, -0.25)) * 0.02 / stretch, dot(p.xy, vec2f(0.25, 1.0)) * 0.2 / stretch, F.beat * 0.0625)) + much - 0.35);
      line_ = max(rows * broken * (1.0 - wide), turns); if (far < 6000.0) { light_line = shore_lines(p, far, ax, ay) * eased(6000.0, 2500.0, far); }
    } else if (plant) {
      leafy = true;
      // a bush is one flat colour with a few leaves picked out: ink where a leaf is darker than its neighbours, light where it is brighter
      var round_about = 0.0; for (var i = 0; i < 8; i++) { let a = f32(i) * 2.39996; round_about += dot(agx(min(textureSampleLevel(seen, smooth_stop, v.uv + vec2f(cos(a), sin(a)) * sqrt(f32(i) + 0.5) * 4.6 * k / F.size, 0.0).rgb, vec3f(4.0)) * lens_), vec3f(0.2126, 0.7152, 0.0722)) / 8.0; }
      let beside = (tone - round_about) / (round_about + 0.04); let blow = gust(p.xy, F.beat) * eased(900.0, 200.0, far);
      line_ = mix(eased(-0.10, -0.34, beside) * 0.9, eased(0.10, 0.40, beside) * 0.8, page); light_line = eased(0.16, 0.42, beside + 0.10 * blow) * 0.55 * (1.0 - page);
      step_ = washes(clamp(round_about * (1.0 + 0.10 * blow) + 0.06 * blot, 0.0, 1.0), 6.0);
    } else {
      let g1 = length(vec2f(dot(ax, up), dot(ay, up)));
      let way_ = select(normalize(vec3f(1.0, 0.45, 0.0)), normalize(vec3f(0.9, 0.35, 0.55)), stone); let g2 = length(vec2f(dot(ax, way_), dot(ay, way_))); let level_ = eased(0.86, 0.97, abs(n.z));
      // on level ground the first lines would run apart, so there the second ones take over
      let first = ruled(high, g1, much, p, 5.0) * (1.0 - level_); let second = ruled(dot(p, way_), g2, max(much * 1.7 - 0.95, 0.0), p.yzx, 5.0); let flat_ = ruled(dot(p, way_), g2, much * 0.75, p, 5.0) * level_;
      line_ = max(max(max(first, flat_), second * 0.9) * (1.0 - wide), turns);
      // what is only now coming to be is lines before it is anything else. Then the colour runs in from one side
      if (made < 1.0) { let turn_in = 0.5 + 0.5 * patchy(p, far * 2.5); laid = eased(0.0, 0.10, made * 1.5 - 0.42 - turn_in); line_ *= mix(eased(0.0, 0.10, made * 1.8 - turn_in * 0.8), 1.0, laid); }
    }
    // the outline. It is broad where the next thing lies far behind, and fine where a face only turns away
    var rim = 0.0; let plane = dot(rel, n); let shiver = vec2f(patchy(p + 7.0, far * 0.3), patchy(p.zxy, far * 0.3)) * 0.9;
    for (var i = 0; i < 8; i++) {
      let near_ = i < 4; let d = array(vec2f(1.0, 0.0), vec2f(0.0, 1.0), vec2f(-1.0, 0.0), vec2f(0.0, -1.0))[i & 3]; let w = d * select(2.1, 1.0, near_) * k + shiver * k; let q = px + vec2i(round(w));
      let zq = depth_at(q); let there = is_sea(q); if (there != sea) { if (near_) { rim = max(rim, 0.85); } continue; }
      if (zq <= 0.0) { rim = max(rim, 1.0); continue; } if (wide >= 1.0) { continue; }
      let rq = spot_at(v.uv + w / F.size, zq); let l = length(rq); let away = abs(dot(rq, n) - plane) / far;
      if (l > far) { rim = max(rim, select(eased(0.03, 0.10, (l - far) / far), eased(0.004, 0.012, away + (l - far) / far * 0.25), near_) * select(1.0, 0.8, plant)); }
      if (near_ && stone) { let nq = normalize(textureLoad(g_normal, at_most(q), 0).xyz); rim = max(rim, eased(0.75, 0.25, dot(n, nq)) * 0.7); }
    }
    line_ = max(line_, rim * mix(1.0, 0.75, page));
  }
  // clouds: bare paper with a line round them, and shade that follows their bellies. They hide the lines behind them
  if (cloud > 0.02 && lofty < 90000.0) {
    let o = 2.0 * k / F.size; let grow = vec2f(cloud_open(v.uv + vec2f(o.x, 0.0)) - cloud_open(v.uv - vec2f(o.x, 0.0)), cloud_open(v.uv + vec2f(0.0, o.y)) - cloud_open(v.uv - vec2f(0.0, o.y)));
    let body = eased(0.20, 0.70, cloud); let rim = clamp(length(grow) * 1.5 - 0.10, 0.0, 1.0) * eased(0.10, 0.35, cloud) * eased(0.97, 0.70, cloud); let near_ = eased(90000.0, 12000.0, cloud_way);
    let spot_ = toward * cloud_way; let e = asin(clamp(toward.z, -1.0, 1.0));
    let belly = ruled(e + 0.05 * tone + 0.02 * noise(spot_ / 2600.0), F.pixel * 1.1, mix(eased(0.80, 0.40, tone) * 0.55 * near_, eased(0.35, 0.95, tone) * 0.5, page), spot_ / 3000.0, 5.5);
    line_ = max(line_ * (1.0 - body), max(rim * 0.8, belly * body * 0.7)); fill = mix(1.0, 0.5, body); air = mix(air, mix(0.55, 1.0, near_), body);
  }

  hue = mix(vec3f(1.0), hue, laid); step_ = mix(select(0.92, 0.10, page > 0.5), step_, laid);
  // by day
  let lit = eased(0.55, 0.95, tone);
  let depth_ = mix(0.40, 1.0, eased(0.0, 0.86, step_)); let cool = mix(vec3f(0.74, 0.80, 1.10), vec3f(1.02, 0.995, 0.95), eased(0.15, 0.60, step_));
  let strength = fill * (0.92 + 0.16 * blot) * mix(1.0, 0.55, lit);
  var day = PAPER * mix(vec3f(1.0), hue, clamp(strength, 0.0, 1.1)) * mix(1.0, depth_, mix(0.75, 1.0, fill)) * cool + 0.016 * tooth;
  let pen = mix(mix(INK, INK * 0.6 + 0.16 * hue * vec3f(0.9, 0.55, 0.45), 0.55), vec3f(0.36, 0.42, 0.58), 1.0 - air); day = mix(day, pen, clamp(line_, 0.0, 1.0) * mix(0.45, 0.94, air));
  day = mix(day, PAPER * select(vec3f(1.0), mix(vec3f(1.0), hue, 0.45) * (0.45 + 0.6 * tone), leafy), clamp(light_line, 0.0, 1.0) * 0.85 * air);
  // on the dark page
  let shine = clamp(hue, vec3f(0.0), vec3f(2.2)); var night = NIGHT + shine * step_ * vec3f(0.58, 0.58, 0.62) * mix(1.0, 0.8, fill) + 0.006 * tooth;
  // by moonlight the chalk is cooler
  let chalk = mix(CHALK, vec3f(0.80, 0.90, 1.06), 0.75 * night_ * (1.0 - space));
  night = mix(night, mix(chalk, shine, 0.45) * (0.42 + 1.0 * tone), clamp(line_, 0.0, 1.0) * mix(0.35, 0.9, air) * eased(0.0, 0.10, tone + 0.03));
  night = mix(night, chalk * (0.35 + tone), clamp(light_line, 0.0, 1.0) * 0.8 * air);
  // the two meet at dusk, when the paper has grown as dark as the ink
  let out = mix(day, night, page);
  return vec4f(pow(max(out, vec3f(0.0)), vec3f(2.2)), 1.0);
}
