// Strokes on a sheet: the ways of stuff that flows. A tree of tiles is opened over the sheet as far as an eye can tell lines
// apart. For each tile it is worked out which strokes are seen, and those are drawn. In front of this stands the SHEET.

/// The most tiles that are looked at, and the most strokes that are drawn.
const TILES = 8192u;
const STROKES = 65536u;
/// How far apart lines lie on a page that is 900 high, and from how much of that on a size of strokes is used.
const LINES = 3.4;
const LEAST = 0.72;
/// How many strokes of its own length a bit goes in its life.
const TRAVEL = 3.0;

struct Stroke { at: vec2f, after: f32, long: f32, chance: vec3f, much: f32, level: u32, index: u32, free: vec2f }
struct Heads { start: u32, tail: atomic<u32>, chosen: atomic<u32>, strokes: atomic<u32>, end: u32 }
