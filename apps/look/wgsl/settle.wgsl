// Each picture is taken a little beside the last one, and they are laid over each other. That smooths every edge.

@group(1) @binding(0) var fresh: texture_2d<f32>;
@group(1) @binding(1) var before: texture_2d<f32>;
@group(1) @binding(2) var g_moved: texture_2d<f32>;
@group(1) @binding(3) var g_depth: texture_depth_2d;

fn squeeze(c: vec3f) -> vec3f { return c / (1.0 + max(c.r, max(c.g, c.b))); }
fn spread(c: vec3f) -> vec3f { return c / max(1.0 - max(c.r, max(c.g, c.b)), 1e-5); }
fn split_(c: vec3f) -> vec3f { return vec3f(dot(c, vec3f(0.25, 0.5, 0.25)), dot(c, vec3f(0.5, 0.0, -0.5)), dot(c, vec3f(-0.25, 0.5, -0.25))); }
fn join_(c: vec3f) -> vec3f { return vec3f(c.x + c.y - c.z, c.x + c.z, c.x - c.y - c.z); }

/// Read the picture of before with a filter that keeps it sharp. Catmull and Rom, in five looks.
fn sharp(uv: vec2f) -> vec3f {
  let at = uv * F.size; let c = floor(at - 0.5) + 0.5; let f = at - c;
  let w0 = f * (-0.5 + f * (1.0 - 0.5 * f)); let w1 = 1.0 + f * f * (-2.5 + 1.5 * f); let w2 = f * (0.5 + f * (2.0 - 1.5 * f)); let w3 = f * f * (-0.5 + 0.5 * f);
  let w12 = w1 + w2; let p0 = (c - 1.0) / F.size; let p3 = (c + 2.0) / F.size; let p12 = (c + w2 / w12) / F.size;
  var sum = textureSampleLevel(before, smooth_stop, vec2f(p12.x, p0.y), 0.0) * w12.x * w0.y + textureSampleLevel(before, smooth_stop, vec2f(p0.x, p12.y), 0.0) * w0.x * w12.y
    + textureSampleLevel(before, smooth_stop, p12, 0.0) * w12.x * w12.y + textureSampleLevel(before, smooth_stop, vec2f(p3.x, p12.y), 0.0) * w3.x * w12.y + textureSampleLevel(before, smooth_stop, vec2f(p12.x, p3.y), 0.0) * w12.x * w3.y;
  return max(sum.rgb / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), vec3f(0.0));
}

@fragment fn settle(v: Full) -> @location(0) vec4f {
  let px = vec2i(v.at.xy); let new_ = textureLoad(fresh, px, 0).rgb;
  if (F.tune.x > 0.0) {                                    // for a still: a plain average of all pictures so far
    return vec4f(spread(mix(squeeze(textureLoad(before, px, 0).rgb), squeeze(new_), 1.0 / F.tune.x)), 1.0);
  }
  var low = vec3f(1e9); var high = vec3f(-1e9); var mean = vec3f(0.0); var square = vec3f(0.0); var near = vec2i(0); var top = -1.0;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) {
    let c = split_(squeeze(textureLoad(fresh, clamp(px + vec2i(x, y), vec2i(0), vec2i(F.size) - 1), 0).rgb)); mean += c / 9.0; square += c * c / 9.0;
    let z = textureLoad(g_depth, clamp(px + vec2i(x, y), vec2i(0), vec2i(F.size) - 1), 0); if (z > top) { top = z; near = vec2i(x, y); }
  } }
  let wide = sqrt(max(square - mean * mean, vec3f(0.0))) * 1.25; low = mean - wide; high = mean + wide;
  var moved = textureLoad(g_moved, clamp(px + near, vec2i(0), vec2i(F.size) - 1), 0).xy;
  if (top <= 0.0) { let w = F.last * vec4f(way(v.uv) * 1e7 + F.eye - F.eye_last, 1.0); let s = F.still * vec4f(way(v.uv) * 1e7, 1.0); moved = (s.xy / s.w - w.xy / w.w) * vec2f(0.5, -0.5); }
  let uv = v.uv - moved; if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0)) || F.count < 1.5) { return vec4f(new_, 1.0); }
  let old = clamp(split_(squeeze(sharp(uv))), low, high);
  let much = clamp(0.06 + length(moved * F.size) * 0.004, 0.06, 0.16);
  return vec4f(spread(clamp(join_(mix(old, split_(squeeze(new_)), much)), vec3f(0.0), vec3f(0.9999))), 1.0);
}
