// Lays the page down from its plates. For every pixel it finds the plate and the dot in it, and works out the ink for just
// this height above the ground. So lines are as sharp and as broad on the screen from every height, and they lie still.

struct Sheet {
  /// Where the top left corner of the picture is, in dots, counted from the first plate of this sheet.
  corner: vec2f,
  /// How many dots a pixel is wide.
  step: f32,
  /// How much of this sheet is shown. The rest is shown of the one after it.
  much: f32,
  /// How many plates there are across and down, and where the first of them stands in the list.
  across: u32,
  down: u32,
  first: u32,
  /// How many metres a dot is wide.
  metres: f32,
  /// Where the slanted lines begin, in dots.
  slanted: f32,
}
struct Sheets {
  /// The ground as it is, in one level or two, and then the same of the next date.
  sheets: array<Sheet, 4>,
  /// For each plate of a sheet: its place in the stack, or less than 0 if there is none, how large a dot of this sheet is in
  /// its own, and where the square begins in it. A square may be shown from a coarser plate until its own is ready.
  plates: array<vec4f, 1024>,
}
@group(1) @binding(0) var<uniform> page: Sheets;
@group(1) @binding(1) var p_colour: texture_2d_array<f32>;
@group(1) @binding(2) var p_high: texture_2d_array<u32>;
@group(1) @binding(3) var p_ink: texture_2d_array<f32>;
@group(1) @binding(4) var p_rule: texture_2d_array<u32>;

struct Laid {
  @location(0) colour: vec4f,
  @location(1) face: vec2f,
  @location(2) ink: vec4f,
  @location(3) what: u32,
  @builtin(frag_depth) depth: f32,
}
struct Read {
  here: bool,
  colour: vec4f,
  face: vec3f,
  ink: vec4f,
  what: u32,
  depth: f32,
  /// Metres above the sea.
  high: f32,
  /// When it changes, while one date gives way to the next.
  turn: f32,
}

@vertex fn whole(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}

/// How much ink an outline leaves. `near` is 1 on the line and 0 so far from it that nothing is known, `half` is half its
/// width in pixels, and `px` how many pixels a dot is wide.
fn outlined(near: f32, half: f32, px: f32) -> f32 {
  let d = (1.0 - near) * NEAREST;
  // between two dots a line looks a little farther away than it is
  return stroke(sqrt(max(d * d - 0.17, 0.0)) * px, half) * clamp(near * 12.0, 0.0, 1.0);
}

/// Which plate of a sheet lies under a spot, counted from its first one, and less than 0 if there is none.
fn under(sheet: Sheet, d: vec2f) -> i32 {
  let cell = floor(d / vec2f(DOTS, ROWS));
  if (any(cell < vec2f(0.0)) || cell.x >= f32(sheet.across) || cell.y >= f32(sheet.down)) { return -1; }
  return i32(cell.y) * i32(sheet.across) + i32(cell.x);
}

fn read(sheet: Sheet, px: vec2f, loose: vec4f) -> Read {
  var o: Read;
  let d = sheet.corner + px * sheet.step;
  let k = under(sheet, d);
  if (k < 0) { return o; }
  let plate = page.plates[sheet.first + u32(k)];
  if (plate.x < 0.0) { return o; }
  let size = vec2f(DOTS, ROWS);
  let q = plate.zw + (d - floor(d / size) * size) * plate.y;
  let layer = i32(plate.x);
  let i = vec2i(floor(q)) + RIM;
  let high = textureLoad(p_high, i, layer, 0).rg;
  o.what = high.y & 0xffffu;
  if (o.what == 0u) { return o; }
  o.here = true;

  let uv = (q + f32(RIM)) / vec2f(textureDimensions(p_colour).xy);
  o.colour = textureSampleLevel(p_colour, smooth_, uv, layer, 0.0);
  let kept = textureSampleLevel(p_ink, smooth_, uv, layer, 0.0);
  o.face = unfolded((vec2f(f32(high.y >> 24u), f32((high.y >> 16u) & 255u)) - 127.0) / 127.0);

  // the face goes on from the middle of the dot to this pixel, as a plane
  let off = (fract(q) - 0.5) * vec2f(1.0, -1.0);
  let by = min(dot(o.face, room.toward), -0.08);
  let right = room.right - room.toward * dot(o.face, room.right) / by;
  let up = room.up - room.toward * dot(o.face, room.up) / by;
  // in dots of this sheet
  let tall = bitcast<f32>(high.x) / sheet.metres + clamp(right.z * off.x + up.z * off.y, -2.0, 2.0) / plate.y;

  let on = (px - 0.5 * room.size) * vec2f(1.0, -1.0);
  o.high = tall * sheet.metres;
  let from_middle = tall - room.base / sheet.metres;
  let far = (from_middle / sheet.step - room.up.z * on.y) / room.toward.z;
  let wide = 2.0 / (room.high * room.size.y);
  o.depth = room.deep.x + room.deep.y * far * wide;

  // the lines on its face
  var line = NO_LINE;
  if (hand_of(o.what) != BARE) {
    let rule = textureLoad(p_rule, min(i, vec2i(textureDimensions(p_rule).xy) - 1), layer * RULED, 0);
    if (rule.z != 0u) {
      let a = unruled(rule.x, rule.z, off * vec2f(1.0, -1.0));
      let b = unruled(rule.y, rule.w, off * vec2f(1.0, -1.0));
      let px_ = sheet.step * plate.y;
      line = own_lines(vec2f(a.x, a.y * px_), vec2f(b.x, b.y * px_), loose);
    } else {
      // where it is on the plan, in dots
      let ground = vec3f(d.x, -d.y / SLANT - tall * LEAN, tall);
      let slanted = sheet.slanted + dot(ground, SLANTED);
      line = level_lines(
        vec2f(tall * sheet.metres, length(vec2f(right.z, up.z)) * sheet.step * sheet.metres),
        vec2f(slanted, length(vec2f(dot(right, SLANTED), dot(up, SLANTED))) * sheet.step),
        level_of(o.face), loose,
      );
    }
  }
  // the outline of a whole thing is broad, and the lines inside it are fine. A pen presses now more and now less
  let wide_dot = 1.0 / (sheet.step * plate.y);
  let press = (1.0 + 0.35 * loose.z) * room.fine;
  let outline = max(outlined(kept.x, 0.85 * press, wide_dot), 0.9 * outlined(kept.y, 0.30 * press, wide_dot));
  o.ink = vec4f(line, outline, kept.z);
  o.turn = kept.w;
  return o;
}

/// The ground at one date. Two sheets may show the same thing, one of them finer. Only their colours and outlines are not
/// quite the same, and those go over from one to the other.
fn ground_at(date: u32, px: vec2f, loose: vec4f) -> Read {
  var a = read(page.sheets[date], px, loose);
  let much = page.sheets[date].much;
  if (much < 1.0) {
    let b = read(page.sheets[date + 1u], px, loose);
    if (!a.here) { return b; }
    if (b.here) {
      a.colour = mix(b.colour, a.colour, much);
      a.ink = vec4f(a.ink.xy, mix(b.ink.zw, a.ink.zw, much));
    }
  }
  return a;
}

/// Whether a spot is shown from another plate at the next date.
fn changes(px: vec2f) -> bool {
  let sheet = page.sheets[0];
  let k = under(sheet, sheet.corner + px * sheet.step);
  return k >= 0 && any(page.plates[sheet.first + u32(k)] != page.plates[page.sheets[2].first + u32(k)]);
}

/// The next date is drawn over this one. First come the lines of what is new, and then its colour runs in from somewhere. Each
/// thing has its own moment for it.
fn redrawn(a: Read, b: Read, loose: vec4f) -> Read {
  // whatever stands higher is what comes or goes
  let turn = select(b.turn, a.turn, a.here && (!b.here || a.high > b.high + 0.2));
  let t = clamp((room.next - 0.55 * turn) / 0.45, 0.0, 1.0);
  let ran = 0.5 + 0.5 * loose.z;
  let drawn = eased(0.0, 0.2, t * 1.8 - ran * 0.6);
  let laid = eased(0.0, 0.2, t * 1.8 - 0.6 - ran);
  var o = a;
  if (laid > 0.5 || !a.here) { o = b; }
  if (a.here && b.here) { o.colour = mix(a.colour, b.colour, laid); }
  o.ink.z = max(a.ink.z * (1.0 - laid), b.ink.z * drawn);
  return o;
}

@fragment fn lay(@builtin(position) at: vec4f) -> Laid {
  let loose = drift(at.xy);
  var a = ground_at(0u, at.xy, loose);
  if (room.next > 0.0 && changes(at.xy)) { a = redrawn(a, ground_at(2u, at.xy, loose), loose); }
  if (!a.here) { discard; }
  return Laid(a.colour, folded(a.face), a.ink, a.what, a.depth);
}
