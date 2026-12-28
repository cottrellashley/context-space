// Light and ink. This goes once over the whole picture, after everything in it has been laid down. It works out the light
// as it is in nature, lays the colour as a wash in a few flat steps, and lets the pen leave its ink where it is dark. On
// the dark page of the night and of space it is the other way round, and the lines are bright.

@group(1) @binding(0) var l_colour: texture_2d<f32>;
@group(1) @binding(1) var l_face: texture_2d<f32>;
@group(1) @binding(2) var l_ink: texture_2d<f32>;
@group(1) @binding(3) var l_what: texture_2d<u32>;
@group(1) @binding(4) var l_depth: texture_depth_2d;
@group(1) @binding(5) var shades: texture_depth_2d_array;
@group(1) @binding(6) var in_shade: sampler_comparison;

const PAPER = vec3f(0.972, 0.948, 0.892);
const NIGHT = vec3f(0.032, 0.038, 0.070);
const INK = vec3f(0.070, 0.066, 0.135);
const CHALK = vec3f(1.0, 0.930, 0.780);

@vertex fn whole(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}

/// Brings any brightness into what a screen can show, and keeps the colours true. AgX by Troy Sobotka, with the curve
/// fitted by Benjamin Wrensch, and a little more contrast.
fn shown(c: vec3f) -> vec3f {
  let into_ = mat3x3f(0.842479062, 0.042328242, 0.042375655, 0.0784336, 0.878468636, 0.0784336, 0.079223745, 0.079166127, 0.879142974);
  let back = mat3x3f(1.196879005, -0.052896852, -0.052971636, -0.098020881, 1.15190313, -0.09804345, -0.099029744, -0.098961177, 1.151073673);
  let x = clamp((log2(max(into_ * c, vec3f(1e-10))) + 12.47393) / 16.5, vec3f(0.0), vec3f(1.0));
  let x2 = x * x;
  let x4 = x2 * x2;
  var v = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
  v = pow(max(v, vec3f(0.0)), vec3f(1.22));
  v = mix(vec3f(grey(v)), v, 1.18);
  return max(back * v, vec3f(0.0));
}

/// A smooth run of tones, laid as a few flat washes with soft edges.
fn washes(t: f32, many: f32) -> f32 {
  let f = t * many;
  let i = floor(f);
  return (i + smoothstep(0.30, 0.70, f - i)) / many;
}

/// How much of the lamp is seen past other things, 0 to 1. `date` is 0 for what stands there now, and 1 for the next date.
fn past_things(p: vec3f, n: vec3f, date: i32) -> f32 {
  // it asks for spots up to three dots away. The more a face turns away from the lamp, the deeper it falls off from one dot to
  // the next, so it is asked for a spot that lies so much before it. What lies on the picture is only true to a part of a pixel
  let turned_ = dot(n, room.sun);
  let off = room.dot_.x * (0.3 + 2.6 * sqrt(max(1.0 - turned_ * turned_, 0.0))) + 0.2 * width_at(p);
  let s = room.shade[0] * vec4f(p + n * off, 1.0);
  let uv = s.xy * vec2f(0.5, -0.5) + 0.5;
  if (any(abs(s.xy) > vec2f(1.0))) { return 1.0; }
  let one = 1.0 / f32(textureDimensions(shades).x);
  var lit = 0.0;
  for (var i = 0; i < 9; i++) {
    let o = vec2f(f32(i % 3) - 1.0, f32(i / 3) - 1.0) * one * 1.1;
    lit += textureSampleCompareLevel(shades, in_shade, uv + o, date * 2, s.z);
  }
  return lit / 9.0;
}

/// How much of the sky is seen, roughly: what lies under a roof or between walls sees less of it. It asks how much of a
/// round patch above is covered, in the picture that is taken from straight above.
fn under_sky(p: vec3f, n: vec3f, date: i32) -> f32 {
  let s = room.shade[1] * vec4f(p + n * room.dot_.y * 2.0, 1.0);
  let uv = s.xy * vec2f(0.5, -0.5) + 0.5;
  if (any(abs(s.xy) > vec2f(1.0))) { return 1.0; }
  // some way out from the face, where its sky begins
  let out_ = (room.shade[1] * vec4f(n * room.reach.y, 0.0)).xy * vec2f(0.5, -0.5) * 0.6;
  let wide = abs(room.shade[1][0][0]) * room.reach.y * 0.5;
  var open = 0.0;
  for (var i = 0; i < 12; i++) {
    let a = f32(i) * 2.39996;
    let r = sqrt((f32(i) + 0.5) / 12.0);
    open += textureSampleCompareLevel(shades, in_shade, uv + out_ + vec2f(cos(a), sin(a)) * r * wide, date * 2 + 1, s.z);
  }
  return open / 12.0;
}

/// The outline. It is broad where the next thing lies far behind, and fine where a face only turns away or where two parts
/// of one thing meet.
fn outline(px: vec2i, p: vec3f, n: vec3f, what: u32, shiver: vec2f) -> f32 {
  let wide = width_at(p);
  let k = room.fine;
  let flat_ = dot(p, n);
  let deep = dot(p, room.toward);
  let most = vec2i(room.size) - 1;
  let own = number_of(what);
  var rim = 0.0;
  for (var i = 0; i < 4; i++) {
    let d = array(vec2f(1.0, 0.0), vec2f(0.0, 1.0), vec2f(-1.0, 0.0), vec2f(0.0, -1.0))[i];
    // what lies right beside this spot
    let q = clamp(px + vec2i(d), vec2i(0), most);
    let z = textureLoad(l_depth, q, 0);
    if (z <= 0.0) { rim = 1.0; continue; }
    let r = place_of(vec2f(q) + 0.5, z);
    // how far behind it lies, and how far from the plane of this face, in pixels
    let behind = (dot(r, room.toward) - deep) / wide;
    if (behind > 0.0) {
      rim = max(rim, eased(4.0, 12.0, abs(dot(r, n) - flat_) / wide + behind * 0.2));
      // a whole thing has its outline from however far it is seen
      if (thing_of(textureLoad(l_what, q, 0).r) != thing_of(what)) { rim = max(rim, eased(1.5, 5.0, behind)); }
    }
    let m = unfolded(textureLoad(l_face, q, 0).xy);
    rim = max(rim, eased(0.75, 0.25, dot(n, m)) * 0.7);
    // the line between two parts lies on one side of it only, and gives way where the parts get narrow
    let other = number_of(textureLoad(l_what, q, 0).r);
    if (i < 2 && other != own) {
      let back = number_of(textureLoad(l_what, clamp(px - vec2i(d * 3.0 * k), vec2i(0), most), 0).r);
      let on = number_of(textureLoad(l_what, clamp(q + vec2i(d * 3.0 * k), vec2i(0), most), 0).r);
      rim = max(rim, 0.85 - 0.35 * f32(back != own) - 0.35 * f32(on != other));
    }
    // what lies a little farther off, for the broad outline of a whole thing
    let far_ = clamp(px + vec2i(round(d * 2.1 * k + shiver * k)), vec2i(0), most);
    let y = textureLoad(l_depth, far_, 0);
    if (y <= 0.0) { rim = 1.0; continue; }
    rim = max(rim, eased(40.0, 130.0, (dot(place_of(vec2f(far_) + 0.5, y), room.toward) - deep) / wide));
  }
  return rim;
}

@fragment fn ink(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let px = vec2i(at.xy);
  let z = textureLoad(l_depth, px, 0);
  let tooth = textureSampleLevel(chance_, round_, at.xy / room.fine * 0.0066, 0.0).w;
  if (z <= 0.0) {
    return vec4f(mix(PAPER + 0.016 * tooth, NIGHT + 0.006 * tooth, room.night), 1.0);
  }
  let colour = textureLoad(l_colour, px, 0);
  let n = unfolded(textureLoad(l_face, px, 0).xy);
  let pen_ = textureLoad(l_ink, px, 0);
  let what = textureLoad(l_what, px, 0).r;
  let hand = hand_of(what);
  let p = place_of(at.xy, z);

  // light, as it is in nature
  let turned_ = dot(n, room.sun);
  var lit = lit_of(what);
  let shone = turned_ > 0.0 && grey(room.sunlight) > 1e-6;
  if (shone) { lit *= past_things(p, n, 0); }
  var open = under_sky(p, n, 0);
  if (room.next > 0.0) {
    // the shade of what comes and goes takes as long as they do
    let next = eased(0.25, 0.95, room.next);
    if (shone) { lit = mix(lit, lit_of(what) * past_things(p, n, 1), next); }
    open = mix(open, under_sky(p, n, 1), next);
  }
  open *= colour.a;
  // the ground about lies in the sun by day. On the dark page it is night, or there is no ground
  let level = room.sunlight * max(room.sun.z, 0.0) * (1.0 - room.night) + room.sky;
  let from_sky = room.sky * (0.62 + 0.38 * n.z) * open;
  // the ground about sends some of it back up
  let from_ground = level * vec3f(0.30, 0.27, 0.22) * (0.5 - 0.5 * n.z) * (0.35 + 0.65 * open);
  let through_ = through_of(what);
  let light = room.sunlight * lit * max(turned_, 0.0) + from_sky + from_ground
    + room.sunlight * lit * max(-turned_, 0.0) * through_;

  let glows = hand == GLOWS;
  let all = select(colour.rgb * light, light_out(colour), glows);
  // on the dark page light is drawn together, one stop for about every three, so that a dark rock beside a melted one is seen
  let c = shown(all * pow(max(grey(all), 1e-12), -0.36 * room.night) * room.exposure);
  let tone = grey(c);
  let loose = drift(at.xy);
  let blot = loose.z;
  // what comes to be is drawn as lines first, and then its colour runs in from one side
  let ran = 0.5 + 0.5 * blot;
  let laid = eased(0.0, 0.1, pen_.a * 1.52 - 0.42 - ran);
  let begun = mix(eased(0.0, 0.1, pen_.a * 1.8 - ran * 0.8), 1.0, laid);

  // the wash
  let night = room.night;
  var step_ = mix(tone, washes(clamp(tone + 0.045 * blot, 0.0, 1.0), 5.0), 0.65);
  var hue = max(mix(vec3f(1.0), c / max(tone, 0.02), 1.30), vec3f(0.0));

  // the lines: by day they are thicker where it is darker, and on the dark page where it is brighter
  let much = mix(0.80 * eased(0.70, 0.06, tone), eased(0.02, 0.75, tone), night);
  var rim = pen_.b;
  if (!is_lined(what)) { rim = outline(px, p, n, what, loose.xy * 0.7); }
  let line = max(ink_of(pen_.rg, much, press_of(loose)), rim * mix(1.0, 0.75, night)) * begun;

  hue = mix(vec3f(1.0), hue, laid);
  step_ = mix(select(0.92, 0.10, night > 0.5), step_, laid);

  // by day
  let bright = eased(0.55, 0.95, tone);
  let deep = mix(0.40, 1.0, eased(0.0, 0.86, step_));
  let cool = mix(vec3f(0.74, 0.80, 1.10), vec3f(1.02, 0.995, 0.95), eased(0.15, 0.60, step_));
  let strong = clamp((0.92 + 0.16 * blot) * mix(1.0, 0.55, bright), 0.0, 1.1);
  var day = PAPER * mix(vec3f(1.0), hue, strong) * deep * cool + 0.016 * tooth;
  let nib = mix(INK, INK * 0.6 + 0.16 * hue * vec3f(0.9, 0.55, 0.45), 0.55);
  day = mix(day, nib, clamp(line, 0.0, 1.0) * 0.94);

  // on the dark page
  let shine = clamp(hue, vec3f(0.0), vec3f(2.2));
  // what glows is painted at full strength, and what is only lit leaves room for the lines
  var dark = NIGHT + shine * step_ * select(vec3f(0.58, 0.58, 0.62), vec3f(1.12), glows) + 0.006 * tooth;
  dark = mix(dark, mix(CHALK, shine, 0.45) * (0.42 + tone), clamp(line, 0.0, 1.0) * 0.9 * eased(0.0, 0.10, tone + 0.03));

  return vec4f(mix(day, dark, night), 1.0);
}
