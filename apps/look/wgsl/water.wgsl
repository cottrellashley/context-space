@group(1) @binding(0) var lit: texture_2d<f32>;
@group(1) @binding(1) var g_depth: texture_depth_2d;
@group(1) @binding(4) var shade_map: texture_depth_2d_array;
@group(1) @binding(5) var shade_near: sampler_comparison;

struct Wet { @builtin(position) clip: vec4f, @location(0) p: vec3f, @location(1) q: vec2f, @location(2) now: vec3f, @location(3) before: vec3f }

fn calmed(deep: f32) -> f32 { return clamp(deep * 0.5 + 0.12, 0.0, 1.0); }

@vertex fn sea_net(v: Net) -> Wet {
  let c = corner(v, CELLS); var o: Wet; var at = c.xy; var h = 0.0;
  if (c.z < 60.0) { let s = sea_shift(c.xy, c.z, calmed(-ground_height(c.xy, c.z))); at += s.xy; h = s.z; }
  let p = lay(at, h); let e = p - F.eye; o.p = e; o.q = c.xy; o.clip = F.clip * vec4f(e, 1.0);
  o.now = (F.still * vec4f(e, 1.0)).xyw; o.before = (F.last * vec4f(p - F.eye_last, 1.0)).xyw; return o;
}

struct Water { @location(0) light: vec4f, @location(1) moved: vec2f }

@fragment fn sea_paint(v: Wet) -> Water {
  let q = v.q; let dx = dpdx(q); let dy = dpdy(q); let far = length(v.p); let toward = v.p / far; let p = v.p + F.eye; let px = vec2i(v.clip.xy); let uv = v.clip.xy / F.size;
  let up = normalize(vec3f(p.xy, p.z + F.globe)); let g = on_globe(p); let floor_ = ground_height(q, max(length(dx), length(dy))); let deep = max(above_sea(p) - floor_, 0.0);
  let face = sea_face(q, dx, dy, calmed(deep)); var n = turn(q, normalize(vec3f(-face.slope, 1.0)));
  // a wave never shows its back
  let back = dot(n, -toward); if (back < 0.02) { n = normalize(n - toward * (0.02 - back)); }
  let facing = max(dot(n, -toward), 0.02); let dice = chance(v.clip.xy);
  let sun = air_sun(g, F.lamp.xyz) * F.lamp.w; var seen = 1.0; if (sun.r > 1e-10) { seen = past_hills(p + up * 0.5, max(6.0, far * 0.01), dice); if (far < 1200.0) { seen *= past_things(p, up, dice * 6.283); } }
  let above = air_sky(g, up, F.sun); let falls = sun * seen * max(dot(up, F.lamp.xyz), 0.0) + above;

  // what lies under it, bent towards the eye
  let bent = refract(toward, n, 0.75); let steep = max(-dot(bent, up), 0.2); let long = deep / steep;
  let sun_long = deep / sqrt(1.0 - (1.0 - pow(max(dot(up, F.lamp.xyz), 0.0), 2.0)) * 0.5625);
  var under = vec3f(0.0);
  if (deep < 70.0) {
    let to = F.still * vec4f(v.p + bent * min(long, 30.0), 1.0); var look = to.xy / to.w * vec2f(0.5, -0.5) + 0.5;
    if (any(look < vec2f(0.0)) || any(look > vec2f(1.0)) || textureLoad(g_depth, vec2i(look * F.size), 0) > v.clip.z) { look = uv; }
    under = textureSampleLevel(lit, smooth_stop, look, 0.0).rgb * exp(-SEA_TAKES * (long + sun_long));
  }
  let body = SEA_DEEP * falls * (1.0 - exp(-SEA_TAKES * 2.0 * long));

  // what it throws back
  let much = sea_mirror(facing, face.rough); var r = reflect(toward, n); let lift = dot(r, up); r = normalize(r + up * (max(0.0, 0.03 - lift) + 0.6 * sqrt(face.rough) * (1.0 - max(lift, 0.0)))); var sky: vec3f;
  let wide = eased(40000.0, 200000.0, far);
  if (wide < 1.0) { sky = textureSampleLevel(sky_map, smooth_round, sky_uv(r), 0.0).rgb; }
  if (wide > 0.0) { sky = mix(sky, air_look(g + up * 1e-6, r, 1e9, F.sun, 6, 0.5).light, wide); }
  // the glitter of the Sun: how many small faces are tilted just so
  let h = normalize(F.lamp.xyz - toward); let hz = max(dot(h, up), 0.01); let east = turn(q, vec3f(1.0, 0.0, 0.0)); let north = turn(q, vec3f(0.0, 1.0, 0.0));
  let tilt = -vec2f(dot(h, east), dot(h, north)) / hz - face.slope; let s2 = face.rough + 2.2e-5;
  let glint = sun * seen * exp(-dot(tilt, tilt) / s2) / s2 * (0.02 + 0.98 * pow(1.0 - max(dot(h, -toward), 0.0), 5.0)) / (4.0 * max(facing, sqrt(face.rough) * 0.5) * hz * hz * hz * hz);

  // foam where crests fold over, and where the sea meets the rock
  let size_ = max(length(dx), length(dy)); let near = eased(400.0, 60.0, size_ * 1500.0); var white = eased(0.38, 0.12, face.tight) * 0.7;
  let lace = 0.5 + 0.5 * noise(vec3f(q * 1.7, F.beat * 0.25)) + 0.35 * noise(vec3f(q * 6.1, F.beat * 0.4)); let wash = 0.5 + 0.5 * sin(F.beat * 6.28318 / 8.0 + 4.0 * noise(vec3f(q * 0.045, 3.0)));
  let edge = eased(0.15 + 0.9 * wash, 0.0, deep) + 0.55 * eased(3.0, 0.3, deep) * eased(0.62, 0.95, lace);
  white = clamp(max(white, edge * eased(0.25, 0.75, lace + edge * 0.35)), 0.0, 0.92) * eased(6000.0, 1500.0, far);
  var out = mix(under + body, sky, much) + glint; out = mix(out, vec3f(0.78, 0.80, 0.81) * falls, white);
  return Water(vec4f(out, 1.0), (v.now.xy / v.now.z - v.before.xy / v.before.z) * vec2f(0.5, -0.5));
}
