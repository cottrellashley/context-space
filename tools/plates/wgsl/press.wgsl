// Makes the flat picture out of the solid one: four spots of the solid picture become one dot.
//
// The lines are not drawn here. For each dot it is told how dark it has to be before ink is laid there. So the light can
// change afterwards, and a line grows thick or thin with it.

@group(1) @binding(0) var g_colour: texture_2d<f32>;
@group(1) @binding(1) var g_normal: texture_2d<f32>;
@group(1) @binding(2) var g_place: texture_2d<f32>;
@group(1) @binding(3) var g_goes: texture_2d<f32>;
struct Dot { place: vec3f, kind: f32, normal: vec3f, open: f32 }
@group(1) @binding(4) var<storage, read_write> dots: array<Dot>;
struct Old { place: vec3f, goes: f32 }
@group(1) @binding(5) var<storage, read_write> old: array<Old>;
struct Out { colour: u32, relief: u32, came: f32, high: f32 }
@group(1) @binding(6) var<storage, read_write> made: array<Out>;

const IS_SEA = 3.0;
/// How many dots a fine line is wide.
const FINE = 1.4;
/// How far lines are apart where they are closest, in fine lines.
const APART = 3.8;
const TO_EYE = vec3f(0.0, -RISE, SLANT);
const UPWARD = vec3f(0.0, SLANT, RISE);

fn size_of() -> vec2i { return vec2i(textureDimensions(g_place)); }
fn at_most(px: vec2i) -> vec2i { return clamp(px, vec2i(0), size_of() - 1); }
fn kind_at(px: vec2i) -> f32 { let p = textureLoad(g_place, at_most(px), 0); return select(p.w, IS_SEA, p.w == IS_GROUND && p.z + B.middle.z < 0.0); }
fn near_at(px: vec2i) -> f32 { let q = at_most(px); let p = textureLoad(g_place, q, 0).xyz; let k = kind_at(q); return select(p.z * SLANT - p.y * RISE, sea_near(q), k == IS_SEA); }
/// The page place of a spot of the solid picture.
fn page_at(px: vec2f) -> vec2f { return B.corner + vec2f(px.x, f32(size_of().y) - px.y) * vec2f(B.dot, B.middle.w) * 0.5; }
fn sea_near(px: vec2i) -> f32 { let q = at_sea(page_at(vec2f(px) + 0.5)); return -B.middle.z * SLANT - (q.y - B.middle.y) * RISE; }

/// How dark it has to be before a line is drawn here. Lines lie where `s` is whole. `grade` is how much it changes from
/// dot to dot. No line is quite straight or quite even.
fn needed(s: f32, grade: f32, p: vec3f, apart: f32) -> f32 {
  let wide_ = apart * FINE; let level = log2(max(grade * wide_, 1e-9)); let whole = floor(level); let part = level - whole; let size_ = exp2(whole + 1.0);
  let sway = noise(p / (size_ * 9.0)); let press = 1.0 + 0.55 * noise(p / (size_ * 17.0) + 5.0); let u = s / size_ + 0.16 * sway; let g = max(grade / size_, 1e-9);
  let away = 0.5 - abs(fract(u) - 0.5); let other = 0.5 - abs(fract(u + 0.5) - 0.5); let grows = press * 0.25 * (1.0 + part) * wide_;
  // every second line is only laid where it is darker, and before the lines come too close it is not laid at all
  return min(away / g / grows, other / g / (grows * max(1.0 - part, 0.1)) + part);
}

/// How far a step to the right and a step up on the page go on a face that looks this way.
fn across(n: vec3f) -> mat2x3f {
  let facing = max(dot(n, TO_EYE), 0.05); return mat2x3f(vec3f(1.0, 0.0, 0.0) - TO_EYE * (n.x / facing), UPWARD - TO_EYE * (dot(n, UPWARD) / facing));
}

fn bright(px: vec2i) -> f32 {
  let c = textureLoad(g_colour, at_most(px), 0); let n = textureLoad(g_normal, at_most(px), 0).xyz;
  return dot(c.rgb, vec3f(0.2126, 0.7152, 0.0722)) * (0.35 + 0.65 * max(dot(n, vec3f(-0.41, -0.33, 0.85)), 0.0)) * (0.4 + 0.6 * c.a);
}
fn to_screen(c: vec3f) -> vec3f { return select(1.055 * pow(max(c, vec3f(0.0)), vec3f(1.0 / 2.4)) - 0.055, c * 12.92, c < vec3f(0.0031308)); }

@compute @workgroup_size(8, 8) fn press(@builtin(global_invocation_id) id: vec3u) {
  let many = vec2i(B.size); let own = id.xy + vec2u(B.shake); if (any(vec2i(own) >= many)) { return; } let i = own.y * u32(many.x) + own.x; let px = vec2i(own) * 2;
  // what is nearest to the eye counts
  var main_ = px; var top = -1e9; for (var k = 0; k < 4; k++) { let q = px + vec2i(k & 1, k >> 1); let z = near_at(q); if (z > top) { top = z; main_ = q; } }
  let kind = kind_at(main_); let place = textureLoad(g_place, main_, 0).xyz; let ng = textureLoad(g_normal, main_, 0); let page = page_at(vec2f(px) + 1.0); let r = random_of(i, 77u);
  var colour = vec3f(0.0); var open = 0.0; var n = vec3f(0.0); var p = vec3f(0.0); var sum = 0.0;
  for (var k = 0; k < 4; k++) {
    let q = px + vec2i(k & 1, k >> 1); let c = textureLoad(g_colour, q, 0); let same = select(0.0, 1.0, kind_at(q) == kind && top - near_at(q) < B.dot * 4.0);
    colour += c.rgb * same; open += c.a * same; n += textureLoad(g_normal, q, 0).xyz * same; p += textureLoad(g_place, q, 0).xyz * same; sum += same;
  }
  colour /= sum; open /= sum; n = normalize(n + 1e-6); p = p / sum + B.middle.xyz; var ink = 1.2; var spot = p;
  if (kind == IS_SEA) {
    let q = at_sea(page); let deep = max(-ground_height(q, B.dot * 2.0), 0.0); let long = deep * 1.25; spot = vec3f(q, 0.0); n = vec3f(0.0, 0.0, 1.0); open = 1.0;
    colour = colour * exp(-SEA_TAKES * long * 2.0) + SEA_DEEP * (1.0 - exp(-SEA_TAKES * 2.0 * long));
    ink = 1.2 * clamp((log2(deep + 0.35) + 1.52) / 6.9 + (r.x - 0.5) / 255.0, 0.0, 1.0);
  } else if (kind == IS_PLANT) {
    // a bush is one flat colour. Of its leaves only those are told that are darker or brighter than the ones about them
    var about = 0.0; var flat_ = vec3f(0.0); var way_ = vec3f(0.0); var much = 0.0; var here = 0.0; for (var k = 0; k < 4; k++) { here += bright(px + vec2i(k & 1, k >> 1)) / 4.0; }
    for (var k = 0; k < 20; k++) {
      let a = f32(k) * 2.39996; let q = px + 1 + vec2i(round(vec2f(cos(a), sin(a)) * sqrt(f32(k) + 0.5) * 3.0)); if (kind_at(q) != IS_PLANT) { continue; }
      about += bright(q); flat_ += textureLoad(g_colour, at_most(q), 0).rgb; way_ += textureLoad(g_normal, at_most(q), 0).xyz; much += 1.0;
    }
    if (much > 0.0) { about /= much; colour = mix(flat_ / much, colour, 0.15); n = normalize(way_ / much + n * 0.4); ink = 1.2 * (0.5 + 0.5 * clamp((here - about) / (about + 0.02), -1.0, 1.0)); } else { ink = 0.6; }
  } else {
    let e = across(n) * mat2x2f(B.dot, 0.0, 0.0, B.dot); let stone = kind == IS_STONE; let way_ = select(normalize(vec3f(1.0, 0.45, 0.0)), normalize(vec3f(0.9, 0.35, 0.55)), stone); let level_ = eased(0.86, 0.97, abs(n.z));
    let up_ = length(vec2f(e[0].z, e[1].z)); let on = length(vec2f(dot(e[0], way_), dot(e[1], way_)));
    // on level ground the hand lays strokes, and lifts between them. Each row begins and ends at a place of its own
    let row = B.dot * FINE * APART * 1.5; let beside = dot(p.xy, vec2f(-way_.y, way_.x)); let bent = dot(p, way_) + row * 1.6 * noise(vec3f(p.xy / (row * 26.0), 3.0)); let lifts = 1.0 + 1.5 * eased(-0.06, 0.30, noise(vec3f(bent / (row * 1.1), beside / (row * 8.0), 7.0)));
    let first = needed(p.z, up_, p, APART) / max(1.0 - level_, 0.02); let second = (needed(dot(p, way_), on, p.yzx, APART) + 0.95) / 1.7; let flat_ = needed(select(bent, dot(p, way_), stone), on, p, APART) * select(lifts, 1.0, stone) / (0.75 * max(level_, 0.02));
    ink = min(min(first, flat_), second);
  }
  // the outline: broad where the next thing lies far behind, and fine where a face only turns away
  var rim = 0.0;
  for (var k = 0; k < 4; k++) {
    let s = px + vec2i(k & 1, k >> 1); let ks = kind_at(s); let zs = near_at(s); let ns = textureLoad(g_normal, s, 0).xyz; let ps = textureLoad(g_place, s, 0).xyz; var most = 0.0;
    let shiver = vec2f(noise(vec3f(page / B.dot / 23.0, 1.0)), noise(vec3f(page / B.dot / 23.0, 9.0))) * 0.9;
    for (var j = 0; j < 8; j++) {
      let near_ = j < 4; let d = array(vec2f(1.0, 0.0), vec2f(0.0, 1.0), vec2f(-1.0, 0.0), vec2f(0.0, -1.0))[j & 3]; let q = s + vec2i(round((d * select(2.1, 1.0, near_) + shiver) * FINE * 2.0)); let kq = kind_at(q);
      if ((kq == IS_SEA) != (ks == IS_SEA)) { if (near_) { most = max(most, 0.85); } continue; } if (ks == IS_SEA) { continue; }
      let behind = (zs - near_at(q)) / B.dot; let bend = abs(dot(textureLoad(g_place, at_most(q), 0).xyz - ps, ns)) / B.dot;
      if (behind > 0.0) { most = max(most, select(eased(40.0, 130.0, behind), eased(5.0, 14.0, bend + behind * 0.25), near_) * select(1.0, 0.8, ks == IS_PLANT)); }
      if (near_ && ks == IS_STONE && kq == IS_STONE) { most = max(most, eased(0.75, 0.25, dot(ns, textureLoad(g_normal, at_most(q), 0).xyz)) * 0.7); }
    }
    rim += most / 4.0;
  }
  // when it came to look like this: when its own part came, or when what stood before it went
  let before = old[i]; let goes = textureLoad(g_goes, main_, 0).x; var came = -1e6; let first_year = B.step.y;
  if (B.year > first_year && first_year > -1e5) {
    if (ng.w > first_year) { came = ng.w; } else if (distance(before.place, place) > B.dot * 3.0) { came = clamp(before.goes, first_year, B.year); }
  }
  old[i] = Old(place, goes);
  dots[i] = Dot(spot - B.middle.xyz, kind, n, open);
  let c = vec3u(round(to_screen(clamp(colour + (r - 0.5) * 0.0, vec3f(0.0), vec3f(1.0))) * 255.0)); let q = vec4u(round(clamp(vec4f(n.x * 0.5 + 0.5, dot(n, UPWARD) * 0.5 + 0.5, ink / 1.2, rim), vec4f(0.0), vec4f(1.0)) * 255.0));
  made[i] = Out(c.r | (c.g << 8u) | (c.b << 16u) | (u32(kind) << 24u), q.r | (q.g << 8u) | (q.b << 16u) | (q.a << 24u), came, spot.z);
}
