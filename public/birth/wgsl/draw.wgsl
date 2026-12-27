struct Full { @builtin(position) pos: vec4f, @location(0) uv: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> Full { let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u)); return Full(vec4f(p * 2.0 - 1.0, 0.0, 1.0), vec2f(p.x, 1.0 - p.y)); }
@group(1) @binding(0) var a: texture_2d<f32>;
@group(1) @binding(1) var b: texture_2d<f32>;
@group(1) @binding(2) var c: texture_2d<f32>;
@group(1) @binding(3) var d: texture_depth_2d;
fn look(uv: vec2f) -> vec3f { let q = uv * 2.0 - 1.0; return normalize(W.fwd.xyz + W.right.xyz * W.right.w * q.x - W.up.xyz * W.up.w * q.y); }
fn laid(uv: vec2f) -> array<vec4f, 3> { return array<vec4f, 3>(textureSampleLevel(a, lin, uv, 0.0), textureSampleLevel(b, lin, uv, 0.0), textureSampleLevel(c, lin, uv, 0.0)); }

// The light that comes from each spot, as an eye would have it.
@fragment fn light(in: Full) -> @location(0) vec4f {
  let s = laid(in.uv); let k = s[0].w; let cover = smoothstep(0.03, 0.25, k); if (cover <= 0.0) { return vec4f(0.0); }
  let n = normalize(s[0].xyz / k + vec3f(1e-6)); let T = 250.0 * exp2(s[1].w / k * 6.0); let v = look(in.uv);
  let day = sat(dot(n, W.sun.xyz) * 1.05 + 0.02); let rock = mix(vec3f(0.17, 0.15, 0.14), vec3f(0.11, 0.115, 0.125), sat(s[2].x / k));
  let edge = 0.55 + 0.45 * sat(-dot(n, v));                                       // a glowing haze is thinner to look through at the rim
  return vec4f((rock * day * W.sun.w + fire(skinHeat(T)) * edge) * W.show.x * cover, cover);
}
@fragment fn down(in: Full) -> @location(0) vec4f {
  let p = 1.0 / vec2f(textureDimensions(a)); var s = vec4f(0.0); var ws = 0.0;
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { let k = textureSampleLevel(a, lin, in.uv + vec2f(f32(x), f32(y)) * p * 1.5, 0.0); let w = (2.0 - abs(f32(x))) * (2.0 - abs(f32(y))); s += k * w; ws += w; } }
  return s / ws;
}
@fragment fn up(in: Full) -> @location(0) vec4f {      // a is the smaller, wider glow and b the sharper one
  let p = 1.0 / vec2f(textureDimensions(a)); var s = vec4f(0.0);
  for (var y = -1; y <= 1; y++) { for (var x = -1; x <= 1; x++) { s += textureSampleLevel(a, lin, in.uv + vec2f(f32(x), f32(y)) * p, 0.0) * (2.0 - abs(f32(x))) * (2.0 - abs(f32(y))) / 16.0; } }
  return mix(textureSampleLevel(b, lin, in.uv, 0.0), s, 0.72);
}
@fragment fn tone(in: Full) -> @location(0) vec4f {    // a: the light, b: the glow round it
  let v = textureSampleLevel(a, lin, in.uv, 0.0).rgb + textureSampleLevel(b, lin, in.uv, 0.0).rgb * W.pen2.w; let o = clamp(agx(v), vec3f(0.0), vec3f(1.0)); return vec4f(o, lifted(dot(o, vec3f(0.2126, 0.7152, 0.0722))));
}
