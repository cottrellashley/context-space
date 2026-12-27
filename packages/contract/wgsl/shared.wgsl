// What the shader of every form can use. The engine puts this in front of it, and fills in the values.
//
// A form works in its own space. Its middle is the place of the thing, and 1 is its radius, or a metre if the form
// says so. The axes are those of its frame; on a globe x is east, y is north and z is up. The eye and the lamp are
// given in that space too, so a form never has to know where in the universe it is.
//
// Light is linear, in the colours of Rec. 709. The light of today's Sun at the distance of the Earth, falling straight
// on a surface, is 1, and so is what comes back from white chalk there. Glow is told in that measure too. Give true
// values, however bright. Exposure and tone come after, and are not yours to set.

/// There is no date in here, because a chip cannot tell the days of a year apart, let alone the seconds. Work out in
/// `state` whatever follows from the date, or read `entry.since` and `entry.until`.
struct Now {
  /// Years that go by in a second. 0 while time is held still.
  pace: f32,
  /// Years that this one picture covers, and 0 while time is held still. Show the average of whatever is faster.
  shutter: f32,
  /// Beats, for what moves all the time and has no true place, such as waves and swirl. They come from the date, and stop
  /// when it does. After 4,096 they start again, so let every movement repeat in a power of two.
  beat: f32,
  /// How many seconds of the date one beat stands for.
  stands: f32,
  /// The width of the view, in metres, at the distance of this thing.
  across: f32,
  /// How much of the thing is there, 0 to 1, while it comes into view or leaves it. The engine sees to the fading.
  here: f32,
  /// How many pixels across it is on the screen.
  size: f32,
}

/// Who looks. In space the lines of sight meet in the eye. Near the ground there is one angle for everything, and they run
/// side by side, as if the eye were endlessly far away. `to_eye(p)` and `pixel_at(p)` are right in both.
struct Eye {
  /// Where it is. Of no use when the lines of sight run side by side.
  at: vec3f,
  /// How wide a pixel is: at distance 1, or everywhere when they run side by side.
  pixel: f32,
  /// The way it looks.
  toward: vec3f,
  /// Metres in 1 of this space.
  unit: f32,
  /// What is up on the screen.
  up: vec3f,
  /// 1 when the lines of sight run side by side, and 0 when they meet in the eye.
  parallel: f32,
}

/// The star that lights this place.
struct Lamp {
  at: vec3f,
  /// Its own radius.
  radius: f32,
  /// The way to it from the middle of the thing.
  toward: vec3f,
  /// Half the angle it takes up in the sky, in radians, seen from the middle of the thing.
  wide: f32,
  /// What arrives at the middle of the thing, falling straight on it. Where the lamp stands inside the thing, as a star
  /// does in its own disc of dust, it is what arrives at a distance of 1 from the lamp.
  light: vec3f,
}

/// A corner of a shape, before `place` moves it.
struct Vertex {
  at: vec3f,
  normal: vec3f,
  uv: vec2f,
  colour: vec4f,
  /// Its number.
  index: u32,
}

/// A spot on a solid, that a pixel sees.
struct Point {
  at: vec3f,
  /// Where it was before `place` moved it. The grain of a stone starts here, so that it falls with the stone.
  rest: vec3f,
  normal: vec3f,
  uv: vec2f,
  colour: vec4f,
  /// The way to the eye.
  toward: vec3f,
  /// How wide a pixel is here. Leave out what is finer.
  pixel: f32,
  /// Whether its front is seen.
  front: bool,
}

/// What a spot is made of, and how a pen would go over it.
struct Surface {
  /// How much of each colour it sends back, 0 to 1.
  colour: vec3f,
  normal: vec3f,
  /// 0 is a mirror, 1 is chalk.
  rough: f32,
  /// 1 for bare metal, and 0 for everything else.
  metal: f32,
  /// Light of its own.
  glow: vec3f,
  /// What comes through from the other side, as in a leaf.
  through: vec3f,
  /// How open it is to the sky, 0 to 1, where it knows better than the engine can see.
  open: f32,
  /// Less than a half is cut away, for parts that say `cut`.
  cover: f32,
  /// How far it stands out towards the eye from the shape that it is drawn on, in 1 of this space. For parts that say
  /// `deep`, such as a picture of a tree on a card.
  deep: f32,
  /// How far it has come to be, 0 to 1. What comes to be is drawn as lines first, and its colour comes after.
  made: f32,
  /// Where the lines of the pen run: along all spots at which this number is the same. It is told in metres, and lines that
  /// follow one another are always as far apart on the screen. Height above the ground gives level lines, as on a map.
  /// The second number is for the lines that cross the first ones in deep shade. It may come from data, and it may change
  /// with the date. Leave it at `BY_HEIGHT` for level lines, and only the second number at 1e30 for lines that nothing crosses.
  rule: vec2f,
  /// With which hand it is drawn: `STONE`, `LEAVES`, `WATER`, `GAS` or `BARE`.
  hand: u32,
  /// Which part of the thing it is, for things that are made of parts, such as the stones of a wall. The pen draws a fine
  /// line where two parts meet, for as long as they are large enough on the screen. Any number will do.
  part: u32,
}

/// The lines run level, at one height above the ground each, or round a thing in space.
const BY_HEIGHT = vec2f(1e30, 1e30);

/// Ruled lines, closer and broader in the shade. For everything that is hard: rock, walls, skin, wood.
const STONE = 0u;
/// Flat colour with single leaves picked out.
const LEAVES = 1u;
/// Broken rows that run across the wind.
const WATER = 2u;
/// Long soft strokes.
const GAS = 3u;
/// Colour and an outline, and no lines on its face.
const BARE = 4u;

/// A short stretch of a line of sight, inside something that light goes through.
struct Stretch {
  /// Its middle.
  at: vec3f,
  /// How long it is. Give the mean over all of it. So a sheet that is thinner than the stretch still counts in full.
  long: f32,
  /// The way it goes, away from the eye.
  toward: vec3f,
  /// How wide a pixel is here. Leave out what is finer.
  wide: f32,
}

/// What gas, dust, cloud or fire does to light, for each 1 of this space that the light goes through it.
struct Medium {
  /// How much it takes away of each colour. After a way of 1, exp(-takes) is left.
  takes: vec3f,
  /// How much light it sends to the eye: its own, and what it throws this way of the light that falls on it.
  gives: vec3f,
}

/// What was seen along a line of sight.
struct Glow {
  /// The light that came from it.
  light: vec3f,
  /// How much of what is behind still comes through, 0 to 1.
  through: vec3f,
  /// How far along most of it was. This keeps the picture sharp while the view moves.
  depth: f32,
}

/// A spot on the face of a globe.
struct Ground {
  /// Straight up, in the axes of the globe.
  up: vec3f,
  /// In degrees.
  lon: f32,
  lat: f32,
  /// Metres from the middle of the globe, less a whole number of 8,192 metres. The same spot always gets the same
  /// numbers, and they are exact enough for a grain of sand. Noise for anything smaller than a hill starts here.
  metres: vec3f,
  /// How many metres apart the spots are that are being asked for. Leave out what is finer. Maps do so by themselves, and with
  /// a larger step they give the mean of a wider patch.
  step: f32,
  /// For `ground` and `layer`: the height that was found, in metres, and the slope as a normal in the axes of the globe.
  height: f32,
  normal: vec3f,
  /// Where that is on the tiles of the measured maps. Only the engine reads it. To look at a spot beside this one, ask
  /// for it with `beside`.
  spot: vec2f,
}

/// What is seen through something clear, before the clear thing itself is added.
struct Behind {
  /// The light that comes from there.
  light: vec3f,
  /// How far the light went through the clear thing, from there to here, in 1 of this space. On a globe, in metres.
  far: f32,
}

/// A point of light.
struct Spark {
  at: vec3f,
  /// Its radius. It may be far smaller than a pixel: it then gives as much light as it should and no more.
  radius: f32,
  /// The light that leaves its face.
  light: vec3f,
}

/// A spot on a fine line.
struct Thread {
  at: vec3f,
  /// Pixels.
  wide: f32,
  colour: vec3f,
  /// 0 to 1.
  cover: f32,
}

/// A bit of stuff whose path is drawn as one stroke of the pen.
struct Bit {
  /// Its number. For bits that were kept, its place in the list.
  index: u32,
  /// For bits that are sown on a sheet: where, 0 to 1 across the flow and along it.
  at: vec2f,
  /// Which size of stroke it belongs to. 0 is the largest, and each next one is half as large.
  level: u32,
  /// Three numbers of its own, 0 to 1.
  chance: vec3f,
}

/// Where a bit of stuff is.
struct Way {
  at: vec3f,
  /// How much of it is there, 0 to 1.
  here: f32,
  /// The light that it sends to the eye: its own, and what it throws back. A bit of gas or dust that lies in a volume leaves
  /// this at 0, and its stroke takes the light of what is there.
  light: vec3f,
}

/// The event, who looks, and what lights the thing. The engine sets them before it calls a form.
var<private> now: Now;
var<private> eye: Eye;
var<private> lamp: Lamp;

// It also sets:
//
//   state  the numbers of the form, as `gives` names them
//   entry  for a crowd: `since` and `until` in years from now (since is less than 0 for what is there already), `here` for
//          how much of this picture's time it was there, `key`, and the columns that the form reads
//
// And these functions:
//
//   sunlight(p: vec3f) -> vec3f   the light of the lamp that arrives at a point of this space, with air and with the
//                                 shadow of other things. Close to the lamp it grows with the square of the distance.
//                                 The shadow that gas throws on itself is for the form to work out
//   skylight(n: vec3f) -> vec3f   the light of everything else, falling on a surface that faces n
//
// And these, for a `ground` and a `layer`:
//
//   beside(at: Ground, east: f32, north: f32) -> Ground   the spot so many metres from this one. Stay within a few steps
//   a function for each of its maps, and one for its slope. See `maps` in `form.ts`
//
// And this one, in `seen` only:
//
//   look_behind(toward: vec3f, far: f32) -> Behind   what is seen along a ray that goes on that way so far, for light
//                                                    that is bent on its way in
//
// More that can be used is in the files beside this one: `time.wgsl`, `noise.wgsl` and `light.wgsl`.

/// The way from a point to the eye, of length 1.
fn to_eye(p: vec3f) -> vec3f {
  return select(normalize(eye.at - p), -eye.toward, eye.parallel > 0.5);
}

/// How wide a pixel is at a point.
fn pixel_at(p: vec3f) -> f32 {
  return select(eye.pixel * distance(eye.at, p), eye.pixel, eye.parallel > 0.5);
}

/// A plain surface to start from.
fn plain(colour: vec3f, normal: vec3f) -> Surface {
  return Surface(
    colour, normal, 0.8, 0.0, vec3f(0.0), vec3f(0.0), 1.0, 1.0, 0.0, 1.0, BY_HEIGHT, STONE, 0u,
  );
}

/// What `place` gives for a corner of something that is not there. A shape is left out where all its corners are gone.
const GONE = vec3f(1e30);

/// Nothing there: light goes through as if it were not there.
fn nothing() -> Medium {
  return Medium(vec3f(0.0), vec3f(0.0));
}

/// Nothing seen up to a distance: all of what is behind comes through.
fn unseen(far: f32) -> Glow {
  return Glow(vec3f(0.0), vec3f(1.0), far);
}

/// What a stretch of a medium looks like: what it sends to the eye, and what it lets through.
fn through_medium(m: Medium, long: f32) -> Glow {
  let lost = m.takes * long;
  let left = exp(-lost);
  // where next to nothing is taken, the light of the whole stretch comes through
  let kept = select((1.0 - left) / max(m.takes, vec3f(1e-30)), long * (1.0 - 0.5 * lost), lost < vec3f(1e-3));
  return Glow(m.gives * kept, left, 0.5 * long);
}

/// Something near, seen in front of something far. It may be done in any grouping, but never in another order.
fn before(near: Glow, far: Glow) -> Glow {
  let through = near.through * far.through;
  // each counts for the distance by as much as it hides
  let open = dot(near.through, vec3f(1.0 / 3.0));
  let first = 1.0 - open;
  let second = open - dot(through, vec3f(1.0 / 3.0));
  let all = first + second;
  let depth = select(far.depth, (near.depth * first + far.depth * second) / max(all, 1e-9), all > 1e-9);
  return Glow(near.light + near.through * far.light, through, depth);
}

/// A soft step from 0 at `from` to 1 at `to`. It may also run downwards, which `smoothstep` may not.
fn eased(from_: f32, to_: f32, x: f32) -> f32 {
  let t = clamp((x - from_) / (to_ - from_), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}
