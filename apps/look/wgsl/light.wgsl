@group(1) @binding(0) var g_colour: texture_2d<f32>;
@group(1) @binding(1) var g_normal: texture_2d<f32>;
@group(1) @binding(2) var g_more: texture_2d<f32>;
@group(1) @binding(3) var g_depth: texture_depth_2d;
@group(1) @binding(4) var shade_map: texture_depth_2d_array;
@group(1) @binding(5) var shade_near: sampler_comparison;
@group(1) @binding(6) var g_open: texture_2d<f32>;

fn gloss(n: vec3f, v: vec3f, l: vec3f, rough: f32, f0: vec3f) -> vec3f {
  let a = max(rough * rough, 0.002); let h = normalize(v + l); let nh = max(dot(n, h), 0.0); let nv = max(dot(n, v), 1e-3); let nl = max(dot(n, l), 0.0); let vh = max(dot(v, h), 0.0);
  let d = nh * nh * (a * a - 1.0) + 1.0; let D = a * a / (PI_AIR * d * d); let k = a * 0.5; let G = 0.25 / mix(nl * nv * 2.0, nl + nv, a);
  return D * G * 2.0 * nl * (f0 + (1.0 - f0) * pow(1.0 - vh, 5.0)) * PI_AIR;
}

/// The openness is worked out at half size. Of the four values around a pixel, those on the same thing count.
fn known_at(px: vec2i, z: f32) -> vec2f {
  let h = (vec2f(px) - 0.5) * 0.5; let low = floor(h); let f = h - low; let most = vec2i(textureDimensions(g_open)) - 1; var sum = vec2f(0.0); var all = 0.0;
  for (var i = 0; i < 4; i++) {
    let o = vec2f(f32(i & 1), f32(i >> 1)); let q = clamp(vec2i(low + o), vec2i(0), most); let zq = textureLoad(g_depth, q * 2, 0); let w = mix(1.0 - f, f, o);
    let much = (w.x * w.y + 0.01) / (0.004 + abs(z - zq) / max(z, zq)); sum += textureLoad(g_open, q, 0).rg * much; all += much;
  }
  return sum / all;
}

@fragment fn light(v: Full) -> @location(0) vec4f {
  let px = vec2i(v.at.xy); let z = textureLoad(g_depth, px, 0); let toward = way(v.uv); let dice = chance(v.at.xy);
  if (z <= 0.0) { return vec4f(0.0); }
  let rel = spot_at(v.uv, z); let p = rel + F.eye; let c = textureLoad(g_colour, px, 0); let ng = textureLoad(g_normal, px, 0); let more = textureLoad(g_more, px, 0);
  let n = normalize(ng.xyz); let g = on_globe(p); let far = length(rel);
  let known = known_at(px, z); let hidden = known.r; let open = min(c.a, hidden) * mix(1.0, max(c.a, hidden), 0.5);
  let sun = air_sun(g, F.lamp.xyz) * F.lamp.w * known.g; var seen = 1.0; let nl = dot(n, F.lamp.xyz);
  if (max(sun.r, sun.g) > 1e-10) {
    if (far < 2500.0) { seen = past_things(p, n, dice * 6.283); }
    if (seen > 0.0) { seen *= past_hills(p + n * 0.3, select(max(40.0, far * 0.01), 25.0, more.a > 0.5), dice); }
  }
  if (more.a < 0.5) { seen *= caustic(unlay(p), -above_sea(p)); }
  // the ground about, by its own colour, sends light up to whatever leans over it. What hides the sky is lit as well
  let q = unlay(p); let k = i32(max(ceil(log2(max(max(abs(q.x), abs(q.y)), 1.0) / INNER)), 0.0));
  let about = select(vec3f(0.07), textureSampleLevel(colours, smooth_stop, square_uv(q, min(k, SQUARES - 1)), min(k, SQUARES - 1), 5.0).rgb, far < 30000.0 && above_sea(p) > 1.0);
  let up = normalize(g); let level = sun * max(dot(up, F.lamp.xyz), 0.0) + air_sky(g, up, F.sun);
  let sky = air_sky(g, n, F.sun) + max(about - 0.07, vec3f(0.0)) * level * 0.5 * (1.0 - dot(n, up)) * 0.8;
  let hollow = mix(c.rgb, about, 0.35) * level * (1.0 - open) * 0.30;
  var out = c.rgb * (sun * seen * max(nl, 0.0) + sky * open + hollow);
  out += more.rgb * sun * seen * max(-nl, 0.0) + more.rgb * sky * open * 0.4;
  if (ng.a < 0.9) { out += sun * seen * gloss(n, -toward, F.lamp.xyz, ng.a, vec3f(0.04)); let f = 0.04 + 0.96 * pow(1.0 - max(dot(n, -toward), 0.0), 5.0); out += air_sky(g, reflect(toward, n), F.sun) * f * open * (1.0 - ng.a) * 0.6; }
  return vec4f(out, 1.0);
}
