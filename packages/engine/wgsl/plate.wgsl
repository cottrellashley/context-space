// Makes a plate from what was laid down for it. A plate is a square of the ground as the one angle sees it. It is made
// once and looked at many times, so all that can be found out beforehand is found out here: above all, where its outlines
// are. The room in here is that of the plate, and lengths are told in dots.

@group(1) @binding(0) var r_colour: texture_2d<f32>;
@group(1) @binding(1) var r_face: texture_2d<f32>;
@group(1) @binding(2) var r_what: texture_2d<u32>;
@group(1) @binding(3) var r_high: texture_2d<f32>;
@group(1) @binding(4) var r_made: texture_2d<f32>;
@group(1) @binding(5) var r_rule: texture_2d<u32>;
@group(2) @binding(0) var r_pairs: texture_2d<f32>;
@group(2) @binding(1) var r_crowd: texture_2d<f32>;

@vertex fn whole(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}

/// One dot: where it is, counted in dots from the middle of the plate, and how far along the line of sight.
struct Dot { at: vec3f, far: f32, face: vec3f, what: u32 }

fn dot_at(i: vec2i) -> Dot {
  var o: Dot;
  o.what = textureLoad(r_what, i, 0).r;
  if (o.what == 0u) { return o; }
  let on = (vec2f(i) + 0.5 - 0.5 * room.size) * vec2f(1.0, -1.0);
  let high = (textureLoad(r_high, i, 0).r - room.base) * DOTS / room.metres;
  o.far = (high - room.up.z * on.y) / room.toward.z;
  o.at = room.right * on.x + room.up * on.y + room.toward * o.far;
  o.face = unfolded(textureLoad(r_face, i, 0).xy);
  return o;
}

/// How strong a line there is between two dots that lie side by side: a broad one round a whole thing, and a fine one where
/// a face turns away or where two parts meet.
fn between(a: Dot, b: Dot) -> vec2f {
  if (a.what == 0u && b.what == 0u) { return vec2f(0.0); }
  if (a.what == 0u || b.what == 0u) { return vec2f(1.0, 1.0); }
  // how far the one that lies behind is from the plane of the other
  let n = select(b.face, a.face, a.far < b.far);
  let behind = abs(a.far - b.far);
  let off = abs(dot(b.at - a.at, n)) + behind * 0.2;
  var fine = eased(4.0, 12.0, off);
  let broad = eased(40.0, 130.0, behind) * fine;
  fine = max(fine, 0.72 * eased(0.75, 0.25, dot(a.face, b.face)));
  let own = number_of(a.what);
  let other = number_of(b.what);
  if (own != other) { fine = max(fine, 0.8); }
  return vec2f(broad, fine);
}

/// For each dot, how strong the line to its right is and the one below it: broad in x and y, fine in z and w.
@fragment fn pairs(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let i = vec2i(at.xy);
  let most = vec2i(room.size) - 1;
  let own = dot_at(i);
  let right = between(own, dot_at(min(i + vec2i(1, 0), most)));
  let below = between(own, dot_at(min(i + vec2i(0, 1), most)));
  return vec4f(right.x, below.x, right.y, below.y);
}

/// How much of each block of four by four dots is taken up by fine lines.
@fragment fn crowd(@builtin(position) at: vec4f) -> @location(0) vec4f {
  let one = 1.0 / vec2f(textureDimensions(r_pairs));
  let uv = floor(at.xy) * 4.0 * one;
  var sum = 0.0;
  for (var i = 0; i < 4; i++) {
    let p = textureSampleLevel(r_pairs, smooth_, uv + vec2f(1.0 + 2.0 * f32(i & 1), 1.0 + 2.0 * f32(i >> 1)) * one, 0.0);
    sum += p.z + p.w;
  }
  return vec4f(sum / 8.0);
}

struct Plate {
  @location(0) colour: vec4f,
  /// The height above the sea as it is, and which way the dot faces beside what it is.
  @location(1) high: vec2u,
  /// How close the nearest broad and fine lines are, and how far it has come to be.
  @location(2) ink: vec4f,
  @location(3) rule: vec4u,
}

/// How wide the ink of one stretch of an outline spreads, in dots.
const SPREAD = 1.1;

@fragment fn plate(@builtin(position) at: vec4f) -> Plate {
  let i = vec2i(at.xy) + SPARE;
  // The outline goes along the edges of dots, up and down stairs. Each edge leaves a soft blot, and together the blots make
  // a smooth ridge. Edges that stand up and edges that lie down are added up apart, because a slanting line has both.
  var stood = vec2f(0.0);
  var lay = vec2f(0.0);
  for (var y = -3; y <= 3; y++) {
    for (var x = -3; x <= 3; x++) {
      let p = textureLoad(r_pairs, clamp(i + vec2i(x, y), vec2i(0), vec2i(room.size) - 1), 0);
      let o = vec2f(f32(x), f32(y));
      let r = o + vec2f(0.5, 0.0);
      let b = o + vec2f(0.0, 0.5);
      stood += strong(p.xz) * exp(-dot(r, r) / (2.0 * SPREAD * SPREAD));
      lay += strong(p.yw) * exp(-dot(b, b) / (2.0 * SPREAD * SPREAD));
    }
  }
  var ridge = sqrt(stood * stood + lay * lay) / (SPREAD * 2.5066);
  // where fine lines would crowd each other, a pen leaves them out
  let here = (vec2f(i) + 0.5) / (4.0 * vec2f(textureDimensions(r_crowd)));
  let away_ = 4.0 / (4.0 * vec2f(textureDimensions(r_crowd)));
  var many = 0.0;
  for (var k = 0; k < 4; k++) {
    many += textureSampleLevel(r_crowd, smooth_, here + (vec2f(f32(k & 1), f32(k >> 1)) - 0.5) * 1.6 * away_, 0.0).r * 0.25;
  }
  ridge.y *= eased(0.21, 0.13, many);
  let away = SPREAD * sqrt(max(-2.0 * log(max(ridge, vec2f(1e-9))), vec2f(0.0)));

  let what = textureLoad(r_what, i, 0).r;
  let face = vec2u(round(textureLoad(r_face, i, 0).xy * 127.0 + 127.0));
  var o: Plate;
  o.colour = textureLoad(r_colour, i, 0);
  o.high = vec2u(bitcast<u32>(textureLoad(r_high, i, 0).r), (face.x << 24u) | (face.y << 16u) | (what & 0xffffu));
  o.ink = vec4f(clamp(1.0 - away / NEAREST, vec2f(0.0), vec2f(1.0)), textureLoad(r_made, i, 0).r, 0.0);
  o.rule = textureLoad(r_rule, i, 0);
  return o;
}

/// A weaker line is a thinner one. So its ridge is lower, by as much as makes it narrower.
fn strong(s: vec2f) -> vec2f {
  let thin = (1.0 - s) * 1.3 / SPREAD;
  return exp(-0.5 * thin * thin) * clamp(s * 5.0, vec2f(0.0), vec2f(1.0));
}
