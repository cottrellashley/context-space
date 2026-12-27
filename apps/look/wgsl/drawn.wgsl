// The drawn look: ink and a little colour on paper, as in an old book of travels.
//
// Every line lies on the thing itself. It is where the thing would be cut by one of many level sheets, so lines run round
// a column, along the beds of a wall and round a hill, as an engraver would draw them. They are always about as far apart
// on the page. Shade is told by how thick they are.

@group(1) @binding(0) var seen: texture_2d<f32>;
@group(1) @binding(1) var g_normal: texture_2d<f32>;
@group(1) @binding(2) var g_more: texture_2d<f32>;
@group(1) @binding(3) var g_depth: texture_depth_2d;
@group(1) @binding(4) var g_ground: texture_depth_2d;

const PAPER = vec3f(0.955, 0.932, 0.880);
const INK = vec3f(0.115, 0.095, 0.085);

fn depth_at(px: vec2i) -> f32 { return textureLoad(g_depth, clamp(px, vec2i(0), vec2i(F.size) - 1), 0); }
fn is_sea(px: vec2i) -> bool { let c = clamp(px, vec2i(0), vec2i(F.size) - 1); return textureLoad(g_depth, c, 0) > textureLoad(g_ground, c, 0); }

/// Lines where `s` is whole. `grade` is how much it changes from one pixel to the next, `dark` how much ink to lay.
fn ruled(s: f32, grade: f32, dark: f32) -> f32 {
  const APART = 5.2;                                        // pixels between lines
  let level = log2(max(grade * APART, 1e-9)); let whole = floor(level); let part = level - whole;
  // every second line fades while the lines draw closer together, so their number never jumps
  let size_ = exp2(whole + 1.0); let u = s / size_; let g = max(grade / size_, 1e-9);
  let away = abs(fract(u) - 0.5) * -1.0 + 0.5; let other = abs(fract(u + 0.5) - 0.5) * -1.0 + 0.5;
  let wide = dark * 0.5 * mix(1.0, 2.0, part) * APART * 0.5; 
  let one = clamp(wide + 0.5 - away / g, 0.0, 1.0) * min(wide * 2.2, 1.0); let two_wide = wide * (1.0 - part); let two = clamp(two_wide + 0.5 - other / g, 0.0, 1.0) * min(two_wide * 2.2, 1.0);
  return max(one, two);
}

@fragment fn drawn(v: Full) -> @location(0) vec4f {
  let px = vec2i(v.at.xy); let z = depth_at(px); let toward = way(v.uv); let sea = is_sea(px);
  // the tone and the colour, as the near-real look has them, but broader
  var sum = vec3f(0.0); let o = 1.6; for (var i = 0; i < 9; i++) { let d = vec2f(f32(i % 3) - 1.0, f32(i / 3) - 1.0) * o; sum += min(textureSampleLevel(seen, smooth_stop, v.uv + d / F.size, 0.0).rgb, vec3f(4.0)) / 9.0; }
  let c = agx(sum * exp2(F.exposure + 0.8)); let tone = dot(c, vec3f(0.2126, 0.7152, 0.0722));
  let fibre = 0.012 * noise(vec3f(v.at.xy * 0.35, 1.0)) + 0.010 * noise(vec3f(v.at.xy * 0.045, 2.0));
  let hue = c / max(max(c.r, max(c.g, c.b)), 0.02); let blot = 0.5 + 0.5 * noise(vec3f(v.at.xy * 0.012, 5.0));
  var ink = 0.0; var wash = 0.0; var air = 1.0;
  if (z <= 0.0) {
    // the sky is nearly bare paper, with a few long lines where it is darkest
    let e = asin(clamp(toward.z, -1.0, 1.0)); let grade = F.pixel; let lofty = eased(0.02, 0.7, e);
    ink = ruled(e + 0.002 * noise(vec3f(toward * 9.0)), grade * 0.62, lofty * eased(0.75, 0.30, tone) * 0.42) * 0.55; wash = 0.34 * eased(0.0, 0.45, e) + 0.10;
    if (F.sun.z < 0.12) { wash = 0.42; }
  } else {
    let rel = spot_at(v.uv, z); let far = length(rel); let p = rel + F.eye; let up = normalize(vec3f(p.xy, p.z + F.globe));
    var n = normalize(textureLoad(g_normal, px, 0).xyz); if (sea) { n = up; }
    air = exp(-far / 45000.0); let stone = textureLoad(g_more, px, 0).a > 0.5 && !sea;
    let face = min(dot(toward, n), -0.03);
    // how far apart two neighbouring pixels lie on this face
    let wx = way(v.uv + vec2f(1.0 / F.size.x, 0.0)); let wy = way(v.uv + vec2f(0.0, 1.0 / F.size.y));
    let ax = wx * (dot(rel, n) / min(dot(wx, n), -0.02)) - rel; let ay = wy * (dot(rel, n) / min(dot(wy, n), -0.02)) - rel;
    let high = select(p.z, above_sea(p), far > 3000.0); let level_ = abs(n.z);
    let dark = eased(0.80, 0.12, tone);
    if (sea) {
      let d = normalize(vec3f(0.25, 1.0, 0.0)); let wob = 1.6 * noise(vec3f(p.xy * 0.012, 0.5)) + 0.35 * noise(vec3f(p.xy * 0.08, F.beat * 0.125));
      let rows = ruled(dot(p, d) + wob * 3.0, length(vec2f(dot(ax, d), dot(ay, d))), dark * 0.75 + 0.06);
      let broken = eased(-0.35, 0.05, noise(vec3f(dot(p.xy, vec2f(1.0, -0.25)) * 0.02 / max(far * 0.004, 0.2), dot(p.xy, vec2f(0.25, 1.0)) * 0.2 / max(far * 0.004, 0.2), 2.0)) + dark - 0.3);
      ink = rows * broken * 0.85; wash = 0.62;
    } else {
      let s1 = high; let g1 = length(vec2f(dot(ax, up), dot(ay, up)));
      let k = select(normalize(vec3f(1.0, 0.45, 0.0)), normalize(vec3f(0.9, 0.35, 0.55)), stone); let s2 = dot(p, k); let g2 = length(vec2f(dot(ax, k), dot(ay, k)));
      let flat_ = eased(0.86, 0.97, level_);
      // on level ground the first lines would run apart, so there the second ones take over
      let first = ruled(s1, g1, dark) * (1.0 - flat_); let second = ruled(s2, g2, max(dark * 1.7 - 0.85, 0.0)); let level_lines = ruled(s2, g2, dark * 0.8) * flat_;
      ink = max(max(first, level_lines), second * 0.9) * 0.92; wash = select(0.60, 0.42, stone);
    }
    // the outline: where the next thing lies much farther back, or turns away
    var line_ = 0.0; let plane = dot(rel, n);
    for (var i = 0; i < 4; i++) {
      let d = array(vec2i(1, 0), vec2i(0, 1), vec2i(-1, 0), vec2i(0, -1))[i]; let q = px + d; let zq = depth_at(q); let there = is_sea(q);
      if (there != sea) { line_ = max(line_, 0.8); continue; }
      if (zq <= 0.0) { line_ = max(line_, 1.0); continue; }
      let rq = spot_at(v.uv + vec2f(d) / F.size, zq); let away = abs(dot(rq, n) - plane) / far; if (length(rq) > far) { line_ = max(line_, eased(0.004, 0.012, away + (length(rq) - far) / far * 0.25)); }
      if (!sea && stone) { let nq = normalize(textureLoad(g_normal, clamp(q, vec2i(0), vec2i(F.size) - 1), 0).xyz); line_ = max(line_, eased(0.75, 0.25, dot(n, nq)) * 0.8); }
    }
    ink = max(ink, line_);
  }
  let strength = mix(0.30, 1.0, air); var out = mix(PAPER, PAPER * mix(vec3f(1.0), hue, 0.85) * mix(1.0, 0.86 + 0.14 * tone, 0.7), wash * (0.72 + 0.5 * blot)) + fibre;
  out = mix(out, mix(INK, vec3f(0.25, 0.27, 0.36), 1.0 - air), ink * strength);
  return vec4f(pow(max(out, vec3f(0.0)), vec3f(2.2)), 1.0);
}
