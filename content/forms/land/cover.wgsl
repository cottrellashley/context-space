// What covers the dry ground at a date: woods, scrub, olives, fields, or nothing much.
//
// The record says how much of the land each of them had. Here every spot has a chance of its own for each, which never
// changes, and which is better where the lie of the land suits it. The best one wins. So over all of the land each gets the
// share that it should have. When a share grows, its edge creeps outwards, and nothing jumps.
//
// People divide land into plots, and a whole plot is one thing. Woods and scrub know no plots.
//
// The trees and shrubs ask here too, so that they stand where the ground says that they do.

const OPEN = 0u;
const WOODS = 1u;
const SCRUB = 2u;
const OLIVES = 3u;
const FIELDS = 4u;

struct Cover {
  kind: u32,
  /// How surely it is that: 0 at the edge to the next one, and 1 well inside.
  sure: f32,
  /// The plot, if it is one: three numbers of its own, which way its rows run, and how far the edge of it is, in metres.
  own: vec3f,
  rows: vec2f,
  edge: f32,
  /// The way from here to the middle of the plot, to the east and the north.
  middle: vec2f,
}

/// East and north here, in the axes of the globe.
fn east_at(at: Ground) -> vec3f {
  return normalize(vec3f(-at.up.y, at.up.x, 1e-6));
}

fn north_at(at: Ground) -> vec3f {
  return cross(at.up, east_at(at));
}

/// How steeply the bumps are taken for chance. Tried out until as much lies under 0.1 as should.
const LUCK = 7.75;

/// The spot that lies so far away on the ground, in metres.
fn moved(at: Ground, d: vec3f) -> Ground {
  let on = d - at.up * dot(d, at.up);
  let degree = 111320.0;
  var there = at;
  there.metres += on;
  there.lon += dot(on, east_at(at)) / (degree * max(cos(radians(at.lat)), 0.01));
  there.lat += dot(on, north_at(at)) / degree;
  return there;
}

/// How steep the ground is, in metres up for each metre, and the way it falls.
struct Lie { slope: f32, down: vec2f }

fn lie_of(at: Ground) -> Lie {
  let climbs = rise_slope(at);
  let slope = length(climbs);
  return Lie(slope, -climbs / max(slope, 1e-4));
}

/// Chance that is the same for spots close by, and spread round 0 over the land as chance is: a tenth lies below -2.2, and a tenth above 2.2. `size` is in metres.
fn luck(at: Ground, size: f32, seed: f32) -> f32 {
  let s = exp2(round(log2(size)));
  // bent, so that nobody sees the net under it
  let p = at.metres + bumps(at.metres / 512.0 + seed, vec3i(16)).xyz * s * 0.45 + vec3f(517.0, 1291.0, 211.0) * seed;
  let every = vec3i(i32(8192.0 / s));
  let b = bumps(p / s, every).w + 0.55 * bumps(p * 2.0 / s, every * 2).w + 0.3 * bumps(p * 4.0 / s, every * 4).w;
  return b * LUCK;
}

/// The largest bid wins, and wins as often as its share says.
fn bid(share: f32, luck_: f32) -> f32 {
  let below = clamp(1.0 / (1.0 + exp(-luck_)), 0.0005, 0.9995);
  return log(max(share, 1e-6)) - log(-log(below));
}

/// The luck of a whole plot: some from the land around it, and some of its own.
fn luck_of_plot(at: Ground, own: f32, seed: f32) -> f32 {
  let mine = log(clamp(own, 0.001, 0.999) / clamp(1.0 - own, 0.001, 0.999));
  return 0.8 * luck(at, 512.0, seed) + 0.6 * mine;
}

/// How well the land suits each: woods and scrub on slopes, olives lower down, fields where it is level. In hilly country each
/// of them is about 1 on average, so that the shares come out as they should.
fn suits(at: Ground, slope: f32) -> vec4f {
  let level = eased(0.22, 0.03, slope);
  let high = eased(250.0, 700.0, at.height);
  let bare = eased(0.75, 1.3, slope);
  return vec4f(
    (0.50 + 1.2 * (1.0 - level) + 0.9 * high) * (1.0 - bare),
    (0.65 + 0.9 * (1.0 - level)) * (1.0 - 0.7 * bare),
    (0.30 + 1.25 * eased(0.40, 0.08, slope) * (0.4 + 0.6 * (1.0 - level))) * (1.0 - high) * (1.0 - bare),
    (0.05 + 1.60 * level) * (1.0 - high),
  );
}

/// How large a plot is across, in metres.
const PLOT = 64.0;

fn cover_at(at: Ground, slope: f32) -> Cover {
  // the plots: long ones that bend with the land
  let bend = bumps(at.metres / 256.0, vec3i(32)).xyz * 14.0;
  let q = (at.metres + bend) / PLOT;
  let plot = cells(q);
  // a whole plot takes the chance of its middle, and lies as its middle does
  let middle = moved(at, plot.toward * PLOT);
  let lie = lie_of(middle);
  let fit = suits(at, slope);
  let farm = suits(middle, lie.slope);
  let wide = 512.0;
  let farmed = vec2f(
    bid(state.olives * farm.z, luck_of_plot(middle, plot.own.x, 3.0)),
    bid(state.fields * farm.w, luck_of_plot(middle, plot.own.y, 4.0)),
  );
  let wild = vec3f(
    bid(max(1.0 - state.woods - state.scrub - state.olives - state.fields, 0.0), luck(at, wide * 0.5, 5.0)),
    bid(state.woods * fit.x, luck(at, wide, 1.0)),
    bid(state.scrub * fit.y, luck(at, wide * 0.25, 2.0)),
  );
  let best_wild = max(wild.x, max(wild.y, wild.z));
  let best_farmed = max(farmed.x, farmed.y);
  // rows run along the slope, and on level land each plot has its own way
  let turn = (plot.own.z - 0.5) * 1.2 + 0.4;
  let own_way = vec2f(cos(turn), sin(turn));
  let along = normalize(mix(own_way, vec2f(-lie.down.y, lie.down.x), eased(0.05, 0.12, lie.slope)) + 1e-5);
  let edge = (plot.next - plot.near) * 0.5 * PLOT;
  let to = vec2f(dot(plot.toward, east_at(at)), dot(plot.toward, north_at(at))) * PLOT;
  if (best_farmed > best_wild) {
    let kind = select(FIELDS, OLIVES, farmed.x > farmed.y);
    return Cover(kind, 1.0, plot.own, along, edge, to);
  }
  let second = wild.x + wild.y + wild.z - best_wild - min(wild.x, min(wild.y, wild.z));
  let kind = select(select(SCRUB, WOODS, wild.y == best_wild), OPEN, wild.x == best_wild);
  return Cover(kind, eased(0.0, 0.5, best_wild - second), plot.own, along, edge, to);
}
