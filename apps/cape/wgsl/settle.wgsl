// Lays the four pictures of a plate that has come over the line into the stacks that the page is drawn from.
@group(0) @binding(0) var colour: texture_2d<f32>;
@group(0) @binding(1) var facing: texture_2d<f32>;
@group(0) @binding(2) var ink: texture_2d<f32>;
@group(0) @binding(3) var hard: texture_2d<f32>;
@group(0) @binding(4) var smooth_stop: sampler;

@vertex fn all(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { return vec4f(f32((i << 1u) & 2u) * 2.0 - 1.0, f32(i & 2u) * 2.0 - 1.0, 0.0, 1.0); }

/// The pictures lie side by side. This is the spot in the one with this number.
fn side(at: vec4f, k: i32) -> vec2i { return vec2i(at.xy) + vec2i(k * WIDTH, 0); }
/// The facing of land is half as fine.
fn faces(at: vec4f, k: i32) -> f32 {
  let whole = vec2f(textureDimensions(facing)); let wide = whole.x / 3.0; let p = clamp(at.xy * wide / f32(WIDTH), vec2f(0.5), vec2f(wide, whole.y) - 0.5);
  return textureSampleLevel(facing, smooth_stop, (p + vec2f(f32(k) * wide, 0.0)) / whole, 0.0).r;
}
struct Land { @location(0) colour: vec4f, @location(1) relief: vec4f, @location(2) times: vec4f }
struct Rich { @location(0) more: vec4f, @location(1) came: vec4f }

@fragment fn land(@builtin(position) at: vec4f) -> Land {
  // the kind of thing takes the two lowest bits of how open it is
  let first = textureLoad(hard, side(at, 0), 0); let second = textureLoad(hard, side(at, 1), 0); let kind = u32(first.b * 255.0 / 80.0 + 0.5); let open = (u32(faces(at, 2) * 255.0 + 0.5) & 252u) | kind;
  return Land(vec4f(textureLoad(colour, vec2i(at.xy), 0).rgb, f32(open) / 255.0), vec4f(faces(at, 0), faces(at, 1), textureLoad(ink, side(at, 0), 0).r, textureLoad(ink, side(at, 1), 0).r), vec4f(first.rg, second.rg));
}
/// What only buildings have: two more stretches of light, and the moment of each dot.
@fragment fn rich(@builtin(position) at: vec4f) -> Rich {
  return Rich(vec4f(textureLoad(hard, side(at, 2), 0).rg, textureLoad(hard, side(at, 3), 0).rg), vec4f(textureLoad(hard, side(at, 1), 0).b));
}
