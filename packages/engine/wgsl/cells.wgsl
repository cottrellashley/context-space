// How the cells of a globe lie. The engine writes a row of these for each room that the globe is drawn in.

/// A cell of a globe, as it lies in one room.
struct Patch {
  /// How far a spot lies from the middle of the cell, as a cubic in both directions: on the ball in metres, and then in x on
  /// the plan. See `patch.ts`.
  ball: array<vec4f, 16>,
  /// The same in y on the plan.
  plan: array<vec4f, 4>,
  /// The middle on the ball, in metres from that of the globe.
  middle: vec3f,
  /// How many metres apart the numbers of a tile of this level are.
  grain: f32,
  /// The middle once more, less whole rounds of 8,192 metres.
  metres: vec3f,
  /// How far its edge is folded down, in metres.
  fold: f32,
  /// Where the middle is in the room, on the ball and on the page.
  at: vec3f,
  /// How far the globe has become a page.
  flat_: f32,
  page: vec2f,
  /// How wide the whole plan is in the room.
  wide: f32,
  /// The cosine of the latitude at which a metre on the plan is a metre.
  true_: f32,
  /// How much flatter the globe is than a ball.
  round_: f32,
  /// The first of its looks. For each map there are four grains of one date, and then four of the next.
  looks: u32,
  /// For each map, how the date lies between the two that it is told for: see `gone_over`.
  dates: array<vec4f, 8>,
}
@group(2) @binding(0) var<storage, read> patches: array<Patch>;
