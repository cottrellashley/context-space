// What stands on the ground: pines, shrubs and olives. From the one angle that the ground is seen from, a crown is a dome,
// so all of them are part of the height of the ground.
//
// Each stands on a spot of its own, which never changes. It is there while its spot is in woods, scrub or an olive grove.
// When the woods grow, the tree at their edge comes up small and becomes large.

struct Grown {
  /// How high the leaves are above the ground here, in metres. 0 where there are none.
  high: f32,
  /// The way the leaves look.
  normal: vec3f,
  kind: u32,
  own: vec3f,
  /// How near this is to the edge of the crown, 0 at the edge and 1 in the middle.
  deep: f32,
}

/// One size of plant: how far apart, how wide its crown is, how high it stands, and how round it is.
struct Kind {
  kind: u32,
  apart: f32,
  wide: vec2f,
  tall: vec2f,
}

const PINES = Kind(WOODS, 8.0, vec2f(2.6, 4.6), vec2f(6.5, 12.0));
const SHRUBS = Kind(SCRUB, 2.0, vec2f(0.45, 1.25), vec2f(0.5, 1.7));
/// Olives stand in rows, so many metres apart.
const GROVE = Kind(OLIVES, 9.0, vec2f(1.9, 3.0), vec2f(3.6, 5.4));

/// The outline of a crown is a little uneven. `d` is the way from its middle, on the ground.
fn lumps(d: vec3f, own: vec3f, wide: f32, step: f32) -> f32 {
  let p = d / wide * 1.9 + own * 37.0;
  return 1.0 + 0.24 * bumps(p, FAR_ROUND).w * seen_at(wide, step);
}

/// A crown over this spot. `d` goes from its middle to here.
fn crown(d: vec3f, up: vec3f, own: vec3f, size: f32, k: Kind, step: f32) -> Grown {
  let wide = mix(k.wide.x, k.wide.y, own.x) * size;
  let tall = mix(k.tall.x, k.tall.y, own.x * 0.6 + own.y * 0.4) * size;
  let on = d - up * dot(d, up);
  var r = length(on) / wide;
  if (r >= 1.25 || size <= 0.05) { return Grown(0.0, up, OPEN, own, 0.0); }
  r /= lumps(on, own, wide, step);
  if (r >= 1.0) { return Grown(0.0, up, OPEN, own, 0.0); }
  // the upper half of a ball that sits on a stem
  let round_ = sqrt(1.0 - r * r);
  let ball = min(wide * 0.95, tall * 0.8);
  let normal = normalize(on / wide + up * (round_ * 0.9 + 0.08));
  return Grown(tall - ball + ball * round_, normal, k.kind, own, 1.0 - r);
}

/// The highest crown of plants that are strewn about.
fn strewn(at: Ground, k: Kind, slope: f32) -> Grown {
  var best = Grown(0.0, at.up, OPEN, vec3f(0.0), 0.0);
  var next = best;
  var best_to = vec3f(0.0);
  var next_to = vec3f(0.0);
  let p = at.metres / k.apart;
  let every = vec3i(i32(8192.0 / k.apart));
  let base = vec3i(floor(p));
  for (var i = 0; i < 27; i++) {
    let cell = base + vec3i(i % 3, (i / 3) % 3, i / 9) - 1;
    let own = random(cell - every * vec3i(floor(vec3f(cell) / vec3f(every))) + i32(k.kind) * 9973);
    let to = (vec3f(cell) + own - p) * k.apart;
    // the points fill space, and only those close to the ground stand on it
    let off = abs(dot(to, at.up)) / k.apart;
    if (off > 0.42) { continue; }
    let g = crown(-to, at.up, fract(own * 57.31 + own.yzx * 13.7), eased(0.42, 0.25, off), k, at.step);
    if (g.high > best.high) { next = best; next_to = best_to; best = g; best_to = to; }
    else if (g.high > next.high) { next = g; next_to = to; }
  }
  // is its spot in the woods?
  for (var i = 0; i < 2; i++) {
    if (best.high <= 0.0) { break; }
    let c = cover_at(moved(at, best_to), slope);
    let much = select(0.0, mix(0.35, 1.0, c.sure), c.kind == k.kind);
    // shrubs stand under the edge of the woods too, and a few in the open
    let few = select(0.0, 0.8, k.kind == SCRUB && ((c.kind == WOODS && best.own.z > 0.55) || (c.kind == OPEN && best.own.z > 0.82)));
    let size = max(much, few);
    if (size > 0.0) {
      let g = crown(-best_to, at.up, best.own, size, k, at.step);
      if (g.high > 0.0) { return g; }
    }
    best = next;
    best_to = next_to;
    next.high = 0.0;
  }
  return Grown(0.0, at.up, OPEN, vec3f(0.0), 0.0);
}

/// An olive of a grove, if one stands over this spot. `to` is the way from here to the middle of the plot, in metres.
fn in_rows(at: Ground, c: Cover, to: vec2f) -> Grown {
  let k = GROVE;
  let across = vec2f(-c.rows.y, c.rows.x);
  let q = vec2f(dot(-to, c.rows), dot(-to, across)) / k.apart;
  let cell = floor(q);
  let own = random(vec3i(vec2i(cell), i32(c.own.x * 8192.0)));
  let off = (q - cell - 0.5 - (own.xy - 0.5) * 0.22) * k.apart;
  let d = c.rows * off.x + across * off.y;
  // none stands on the edge, and a few are missing
  let size = eased(1.0, 4.0, c.edge) * select(1.0, 0.0, own.z > 0.93);
  return crown(east_at(at) * d.x + north_at(at) * d.y, at.up, own, size, k, at.step);
}

/// What stands here. `c` is the cover of this spot.
fn grown_at(at: Ground, c: Cover, slope: f32) -> Grown {
  var g = Grown(0.0, at.up, OPEN, vec3f(0.0), 0.0);
  if (at.step > 6.0) { return g; }
  if (c.kind == OLIVES) { return in_rows(at, c, c.middle); }
  g = strewn(at, PINES, slope);
  if (at.step < 1.2 && c.kind != FIELDS) {
    let s = strewn(at, SHRUBS, slope);
    if (s.high > g.high) { g = s; }
  }
  return g;
}
