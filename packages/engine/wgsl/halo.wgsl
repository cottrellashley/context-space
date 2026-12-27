// The light that something bright throws on the dark page round it. The page is made smaller step by step, and laid over
// itself. By day the page is paper, and nothing on it shines.

@group(1) @binding(0) var soft_: sampler;
@group(1) @binding(1) var from_: texture_2d<f32>;
@group(1) @binding(2) var a: texture_2d<f32>;
@group(1) @binding(3) var b: texture_2d<f32>;
@group(1) @binding(4) var c: texture_2d<f32>;

struct Full { @builtin(position) at: vec4f, @location(0) uv: vec2f }
@vertex fn whole(@builtin(vertex_index) i: u32) -> Full {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y));
}

/// The mean of a patch, a little wider than what one dot stands for.
fn patch_(t: texture_2d<f32>, uv: vec2f, wide: f32) -> vec4f {
  let one = wide / vec2f(textureDimensions(t));
  var sum = vec4f(0.0);
  for (var y = -1; y <= 1; y++) {
    for (var x = -1; x <= 1; x++) {
      let w = (2.0 - abs(f32(x))) * (2.0 - abs(f32(y))) / 16.0;
      sum += w * textureSampleLevel(t, soft_, uv + vec2f(f32(x), f32(y)) * one, 0.0);
    }
  }
  return sum;
}

@fragment fn bright(v: Full) -> @location(0) vec4f {
  let p = patch_(from_, v.uv, 1.6);
  // what glows does, and so does a point of light. What is only lit by the Sun throws nothing
  let warm = max(p.r - p.b * 0.9, 0.0);
  return vec4f(p.rgb * max(smoothstep(0.22, 0.55, warm), p.a), 1.0);
}
@fragment fn smaller(v: Full) -> @location(0) vec4f { return patch_(from_, v.uv, 1.4); }

/// All of the light that is thrown, from the smaller pages. It is soft, so a quarter of the dots each way is enough for it.
@fragment fn halo(v: Full) -> @location(0) vec4f {
  let light = 0.16 * patch_(from_, v.uv, 1.0) + 0.20 * patch_(a, v.uv, 1.0) + 0.24 * patch_(b, v.uv, 1.0) + 0.24 * patch_(c, v.uv, 1.0);
  return vec4f(light.rgb * vec3f(1.0, 0.72, 0.48) * room.night, 1.0);
}

@fragment fn show(v: Full) -> @location(0) vec4f {
  let page = textureLoad(from_, vec2u(v.at.xy), 0).rgb;
  let light = textureSampleLevel(a, soft_, v.uv, 0.0).rgb;
  return vec4f(page + light * (1.0 - page), 1.0);
}
