// The numbers of measured maps. A tile has 256 steps along a side, a number at each end, and one more on every side for the
// slope. They are whole numbers, because those lose nothing on the way. A chip cannot mix them, so they are mixed here.

/// How a spot of a cell is found in a tile. A cell may be shown from the tile of a coarser one that holds it.
struct Look {
  /// Where the cell begins: a whole number of numbers, and the part of a step that is left.
  whole: vec2u,
  part: vec2f,
  /// How many steps of the tile the cell is wide.
  scale: f32,
  /// A number is `(middle + whole) * step`.
  step: f32,
  /// The layer, and in the upper bits how the numbers go together: see `NEAREST_ONE` and `COLOURS`. Less than 0 if there is no
  /// tile.
  layer: i32,
  /// How far it has taken the place of what was there before it came.
  fresh: f32,
  middle: vec4f,
}
@group(2) @binding(1) var<storage, read> looks: array<Look>;
@group(2) @binding(2) var plain_: sampler;

/// Numbers that have no mean, so that only the closest one counts.
const NEAREST_ONE = 1;
/// Colours as the eye sees them, 0 to 255. Their light is mixed.
const COLOURS = 2;

const TILE = 259;
const NONE = -32768;
/// For each map and each date there are four grains to read from. Each is twice as coarse as the one before.
const GRAINS = 4u;
const LONG_AGO = 1e10;

/// The cell that is being drawn, and how far a spot moves on it for a metre to the east and one to the north.
var<private> cell_: u32;
var<private> by_: mat2x2f;

/// Which grain a spot is read from, and how much of it is shown. The rest is shown of the next one. It follows from how far
/// apart the spots are that are asked for, so nothing is ever read more finely than it can be seen.
fn grain_of(step: f32) -> vec2f {
  let d = log2(max(step, 1e-9) / patches[cell_].grain);
  let k = max(ceil(d - 0.5), 0.0);
  if (k >= f32(GRAINS - 1u)) { return vec2f(f32(GRAINS - 1u), 1.0); }
  return vec2f(k, eased(0.0, 0.35, k + 0.5 - d));
}

/// The number of a tile that lies before a spot, counted from the corner of the tile, and how far behind it the spot lies.
struct Near { i: vec2i, f: vec2f }
fn near_in(l: Look, spot: vec2f) -> Near {
  let q = l.part + spot * l.scale;
  let begins = vec2i(l.whole) % TILE;
  let i = clamp(vec2i(floor(q)) + begins, vec2i(1), vec2i(TILE - 3));
  return Near(i, q - vec2f(i - begins));
}

/// Light from the number of a colour.
fn light_of(v: vec4f) -> vec4f {
  let c = clamp(v / 255.0, vec4f(0.0), vec4f(1.0));
  return select(pow((c + 0.055) / 1.055, vec4f(2.4)), c / 12.92, c <= vec4f(0.04045));
}

/// Four by four numbers round a spot, in rows. `base` is taken off each, so that nothing of a slope is lost in high ground.
fn rows_of(tiles: texture_2d_array<i32>, l: Look, band: i32, i: vec2i, usual: f32, base: f32) -> mat4x4f {
  let first = vec2i(l.whole) / TILE * TILE + i;
  let one = 1.0 / vec2f(textureDimensions(tiles).xy);
  let layer = (l.layer & 0xffff) + band;
  let middle = l.middle[band] * l.step;
  let colours = (l.layer >> 16u) == COLOURS;
  var g: array<vec4f, 4>;
  for (var k = 0; k < 4; k++) {
    let v = textureGather(0, tiles, plain_, vec2f(first + vec2i(k & 1, k >> 1u) * 2) * one, layer);
    var n = vec4f(v) * l.step + (middle - base);
    if (colours) { n = light_of(vec4f(v) * l.step + middle) - base; }
    g[k] = select(n, vec4f(usual - base), v == vec4i(NONE));
  }
  return mat4x4f(
    vec4f(g[0].wz, g[1].wz), vec4f(g[0].xy, g[1].xy), vec4f(g[2].wz, g[3].wz), vec4f(g[2].xy, g[3].xy),
  );
}

/// How much each of four numbers in a row counts for a spot between the second and the third, and how that changes from there.
/// With `soft` at 0 it is as sharp as the numbers allow. With 1 it bends so smoothly that no kink shows from close by.
fn taps(f: f32, soft: f32) -> mat2x4f {
  let first = f < 0.5;
  let t = select(f - 1.0, f, first);
  let p = vec3f(0.5 * (0.5 - t) * (0.5 - t), 0.75 - t * t, 0.5 * (0.5 + t) * (0.5 + t));
  let dp = vec3f(t - 0.5, -2.0 * t, t + 0.5);
  let w = select(vec4f(0.0, p), vec4f(p, 0.0), first);
  let d = select(vec4f(0.0, dp), vec4f(dp, 0.0), first);
  let g = 1.0 - f;
  let c = vec4f(g * g * g, 4.0 - 6.0 * f * f + 3.0 * f * f * f, 4.0 - 6.0 * g * g + 3.0 * g * g * g, f * f * f) / 6.0;
  let dc = vec4f(-g * g, 3.0 * f * f - 4.0 * f, 4.0 * g - 3.0 * g * g, f * f) * 0.5;
  return mat2x4f(mix(w, c, soft), mix(d, dc, soft));
}

/// The number at a spot among four by four, and how much it changes for each metre to the east and to the north.
fn mixed_from(rows: mat4x4f, f: vec2f, scale: f32, base: f32, step: f32) -> vec3f {
  let wide = patches[cell_].grain * 256.0 / scale;
  let soft = clamp(wide / step - 1.0, 0.0, 1.0);
  let x = taps(f.x, soft);
  let y = taps(f.y, soft);
  let along = x[0] * rows;
  let slope = vec2f(dot(x[1] * rows, y[0]), dot(along, y[1])) * scale;
  return vec3f(base + dot(along, y[0]), slope * by_);
}
fn base_of(l: Look, band: i32) -> f32 {
  return select(l.middle[band] * l.step, 0.0, (l.layer >> 16u) == COLOURS);
}

/// Of the four numbers round a spot the one that counts most there. Those that are the same count together, so what was measured
/// on a coarse net does not show its squares from close by.
fn most_near(tiles: texture_2d_array<i32>, l: Look, band: i32, spot: vec2f) -> i32 {
  let n = near_in(l, spot);
  let first = vec2i(l.whole) / TILE * TILE + n.i;
  let v = textureGather(0, tiles, plain_, vec2f(first + 1) / vec2f(textureDimensions(tiles).xy), (l.layer & 0xffff) + band);
  let f = clamp(n.f, vec2f(0.0), vec2f(1.0));
  let each = vec4f((1.0 - f.x) * f.y, f.x * f.y, f.x * (1.0 - f.y), (1.0 - f.x) * (1.0 - f.y));
  var best = v.x;
  var most = 0.0;
  for (var k = 0; k < 4; k++) {
    let much = dot(each, select(vec4f(0.0), vec4f(1.0), v == vec4i(v[k])));
    if (much > most) {
      most = much;
      best = v[k];
    }
  }
  return best;
}

/// What one tile says at a spot. `usual` stands where nobody measured.
fn read_tile(tiles: texture_2d_array<i32>, l: Look, band: i32, usual: f32, at: Ground) -> vec3f {
  if (l.layer < 0) { return vec3f(usual, 0.0, 0.0); }
  if ((l.layer >> 16u) == NEAREST_ONE) {
    let v = most_near(tiles, l, band, at.spot);
    return vec3f(select((l.middle[band] + f32(v)) * l.step, usual, v == NONE), 0.0, 0.0);
  }
  let n = near_in(l, at.spot);
  let base = base_of(l, band);
  return mixed_from(rows_of(tiles, l, band, n.i, usual, base), n.f, l.scale, base, at.step);
}

/// Whether something is to come after the date: another map that this one goes over into, or the first of all. The numbers of a
/// date are how far it lies from one map to the next, 0 to 1, how many years are left to the next, how many have gone by since
/// the one before, and 1 if there is none before, so that all of time has gone by.
fn goes_on(date: vec4f) -> bool { return date.x > 0.0 || date.w > 0.0; }

/// How far each of four places has gone over to the next map, which was so for `age` years at its date. A place that was made anew
/// between the two dates goes over at once, on its own day. All others are the same on both maps, or as good as the same, and go
/// over so slowly that nobody sees it.
fn gone_over(age: vec4f, date: vec4f) -> vec4f {
  let anew = (age >= vec4f(0.0)) & (age <= vec4f(date.y + date.z));
  return select(vec4f(date.x), select(vec4f(0.0), vec4f(1.0), age >= vec4f(date.y)), anew);
}

/// The looks that say for how long each place was as the next map tells, or less than 0 if they are not told for its date.
fn ages_of(map: u32, ages: u32) -> i32 {
  let same = patches[cell_].dates[map].y == patches[cell_].dates[ages].y;
  return select(-16, i32(patches[cell_].looks + ages * 2u * GRAINS + GRAINS), same);
}

/// The same between two dates. `ages` says for each number how many years before the second date its place was made anew. Each
/// number is taken from the one date or the other before they are mixed, so what is mixed is the ground of one moment.
fn read_grain(
  tiles: texture_2d_array<i32>, ages: texture_2d_array<i32>, first: u32, first_age: i32, band: i32, usual: f32,
  at: Ground, date: vec4f,
) -> vec3f {
  let a = looks[first];
  let b = looks[first + GRAINS];
  let alone = date.w > 0.0;
  if (!goes_on(date) || b.layer < 0) { return read_tile(tiles, a, band, usual, at); }
  if (a.layer < 0 && !alone) { return read_tile(tiles, b, band, usual, at); }
  var gone = date.x;
  if (first_age >= 0) {
    let s = looks[first_age];
    if (s.layer >= 0 && (alone || a.scale == b.scale) && s.scale == b.scale && (b.layer >> 16u) != NEAREST_ONE) {
      let n = near_in(b, at.spot);
      let base = base_of(b, band);
      let before = vec4f(usual - base);
      var rows = mat4x4f(before, before, before, before);
      if (!alone) { rows = rows_of(tiles, a, band, n.i, usual, base); }
      let next = rows_of(tiles, b, band, n.i, usual, base);
      let age = rows_of(ages, s, 0, n.i, -1.0, 0.0);
      for (var r = 0; r < 4; r++) { rows[r] = mix(rows[r], next[r], gone_over(age[r], date)); }
      return mixed_from(rows, n.f, b.scale, base, at.step);
    }
    gone = gone_over(vec4f(read_tile(ages, s, 0, -1.0, at).x), date).x;
  }
  return mix(read_tile(tiles, a, band, usual, at), read_tile(tiles, b, band, usual, at), gone);
}

/// What a map says at a spot, from the grain that can be seen there. `first` is the first of its looks.
fn read_map(
  tiles: texture_2d_array<i32>, ages: texture_2d_array<i32>, first: u32, first_age: i32, band: i32, usual: f32,
  at: Ground, date: vec4f,
) -> vec3f {
  let two = goes_on(date);
  let grain = grain_of(at.step);
  var k = u32(grain.x);
  var much = grain.y;
  // where there is nothing finer, two grains are the same tile
  while (k + 1u < GRAINS && is_next(first + k) && (!two || is_next(first + GRAINS + k))) {
    k++;
    much = 1.0;
  }
  // a tile that has only just come takes the place of the coarser one bit by bit
  var fresh = 1.0;
  if (date.w <= 0.0) { fresh = looks[first + k].fresh; }
  if (two) { fresh = min(fresh, looks[first + GRAINS + k].fresh); }
  much *= fresh;
  let own = read_grain(tiles, ages, first + k, first_age + i32(k), band, usual, at, date);
  if (much >= 1.0 || k + 1u >= GRAINS) { return own; }
  return mix(read_grain(tiles, ages, first + k + 1u, first_age + i32(k) + 1, band, usual, at, date), own, much);
}
/// Whether a look is into the same tile as the one after it.
fn is_next(i: u32) -> bool {
  return looks[i].layer == looks[i + 1u].layer && all(looks[i].whole == looks[i + 1u].whole);
}

/// How many years ago the ground of a spot was made anew.
fn read_ago(ages: texture_2d_array<i32>, first: u32, at: Ground, date: vec4f) -> f32 {
  let k = u32(grain_of(at.step).x);
  if (goes_on(date)) {
    let next = read_tile(ages, looks[first + GRAINS + k], 0, -1.0, at).x;
    if (next >= date.y) { return next - date.y; }
  }
  let age = read_tile(ages, looks[first + k], 0, -1.0, at).x;
  return select(age + date.z, LONG_AGO, age < 0.0);
}
