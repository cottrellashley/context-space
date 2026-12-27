// Lays the four pictures of a plate that has come over the line into the stacks that the page is drawn from.
@group(0) @binding(0) var colour: texture_2d<f32>;
@group(0) @binding(1) var facing: texture_2d<f32>;
@group(0) @binding(2) var ink: texture_2d<f32>;
@group(0) @binding(3) var hard: texture_2d<f32>;

@vertex fn all(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32((i << 1u) & 2u) * 2.0 - 1.0, f32(i & 2u) * 2.0 - 1.0, 0.0, 1.0); }

/// The pictures lie side by side. This is the value in the one with this number.
fn side(from_: texture_2d<f32>, at: vec4f, k: i32) -> f32 { return textureLoad(from_, vec2i(at.xy) + vec2i(k * WIDTH, 0), 0).r; }
struct Land { @location(0) colour: vec4f, @location(1) relief: vec4f, @location(2) times: vec4f }
struct Rich { @location(0) more: vec4f, @location(1) came: vec4f }

@fragment fn land(@builtin(position) at: vec4f) -> Land {
  // the kind of thing takes the two lowest bits of how open it is
  let kind = u32(side(hard, at, 0) * 255.0 / 80.0 + 0.5); let open = (u32(side(facing, at, 2) * 255.0 + 0.5) & 252u) | kind;
  return Land(vec4f(textureLoad(colour, vec2i(at.xy), 0).rgb, f32(open) / 255.0), vec4f(side(facing, at, 0), side(facing, at, 1), side(ink, at, 0), side(ink, at, 1)), vec4f(side(hard, at, 1), side(hard, at, 2), side(hard, at, 3), side(hard, at, 4)));
}
/// What only buildings have: two more stretches of light, and the moment of each dot.
@fragment fn rich(@builtin(position) at: vec4f) -> Rich {
  var came = 1.0; if (i32(textureDimensions(hard).x) > WIDTH * 9) { came = side(hard, at, 9); }
  return Rich(vec4f(side(hard, at, 5), side(hard, at, 6), side(hard, at, 7), side(hard, at, 8)), vec4f(came));
}
