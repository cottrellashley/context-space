// The air between the eye and everything else, and the sky where there is nothing else.

@group(1) @binding(0) var lit: texture_2d<f32>;
@group(1) @binding(1) var g_depth: texture_depth_2d;

/// The face of the Sun. It is a little darker towards its edge.
fn sun_disc(toward: vec3f) -> vec3f {
  let a = length(cross(toward, F.sun)); if (dot(toward, F.sun) < 0.0 || a > 0.00475) { return vec3f(0.0); }
  let m = sqrt(max(0.0, 1.0 - pow(a / 0.00465, 2.0))); return vec3f(46000.0) * (1.0 - vec3f(0.5, 0.6, 0.75) * (1.0 - m)) * eased(0.00475, 0.0045, a);
}

@fragment fn through_air(v: Full) -> @location(0) vec4f {
  let px = vec2i(v.at.xy); let z = textureLoad(g_depth, px, 0); let toward = way(v.uv); let dice = chance(v.at.xy); let eye = on_globe(F.eye);
  if (z <= 0.0) { let sky = air_look(eye, toward, 1e9, F.sun, 28, dice); return vec4f(sky.light + sun_disc(toward) * sky.through, 1.0); }
  let air = air_look(eye, toward, length(spot_at(v.uv, z)) / F.globe, F.sun, 14, dice);
  return vec4f(textureLoad(lit, px, 0).rgb * air.through + air.light, 1.0);
}

/// The whole sky as the sea below the eye sees it, for the sea to throw back.
@fragment fn sky_round(v: Full) -> @location(0) vec4f {
  let at = unlay(F.eye); return vec4f(air_look(on_globe(lay(at, 3.0)), sky_way(v.uv), 1e9, F.sun, 24, 0.5).light, 1.0);
}
