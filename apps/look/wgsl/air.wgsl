// The air between the eye and everything else, and the sky where there is nothing else.

@group(1) @binding(0) var lit: texture_2d<f32>;
@group(1) @binding(1) var g_depth: texture_depth_2d;
@group(1) @binding(2) var cloud_light: texture_2d<f32>;
@group(1) @binding(3) var cloud_far: texture_2d<f32>;

/// Lay the clouds over what is behind them, with the air that lies before them.
fn clouded(behind: vec3f, far: f32, v: Full, toward: vec3f, dice: f32) -> vec3f {
  let c = textureSampleLevel(cloud_light, smooth_stop, v.uv, 0.0); if (c.a > 0.998) { return behind; }
  let size_ = vec2i(textureDimensions(cloud_far)); let d = exp2(textureLoad(cloud_far, min(vec2i(v.at.xy) / 2, size_ - 1), 0).r); if (d >= far || d > 1e8) { return behind; }
  let air = air_look(on_globe(F.eye), toward, d / F.globe, F.sun, 10, dice); return behind * c.a + c.rgb * air.through + air.light * (1.0 - c.a);
}

/// The face of the Sun. It is a little darker towards its edge.
fn sun_disc(toward: vec3f) -> vec3f {
  let a = length(cross(toward, F.sun)); if (dot(toward, F.sun) < 0.0 || a > 0.00475) { return vec3f(0.0); }
  let m = sqrt(max(0.0, 1.0 - pow(a / 0.00465, 2.0))); return vec3f(46000.0) * (1.0 - vec3f(0.5, 0.6, 0.75) * (1.0 - m)) * eased(0.00475, 0.0045, a);
}

@fragment fn through_air(v: Full) -> @location(0) vec4f {
  let px = vec2i(v.at.xy); let z = textureLoad(g_depth, px, 0); let toward = way(v.uv); let dice = chance(v.at.xy); let eye = on_globe(F.eye);
  if (z <= 0.0) { let sky = air_look(eye, toward, 1e9, F.sun, 28, dice); return vec4f(clouded(sky.light + sun_disc(toward) * sky.through, 1e12, v, toward, dice), 1.0); }
  // from a height the drawn world sees farther through the haze, or the land would lose its colours
  let far = length(spot_at(v.uv, z)); let clear_ = select(1.0, mix(1.0, 0.38, eased(1200.0, 7000.0, above_sea(F.eye)) * eased(900000.0, 200000.0, above_sea(F.eye))), F.look > 0.5); let air = air_look(eye, toward, far * clear_ / F.globe, F.sun, 14, dice);
  return vec4f(clouded(textureLoad(lit, px, 0).rgb * air.through + air.light, far, v, toward, dice), 1.0);
}

/// The whole sky as the sea below the eye sees it, for the sea to throw back.
@fragment fn sky_round(v: Full) -> @location(0) vec4f {
  let at = lay(unlay(F.eye), 3.0); let d = sky_way(v.uv); let sky = air_look(on_globe(at), d, 1e9, F.sun, 24, 0.5).light; if (d.z < 0.0) { return vec4f(sky, 1.0); }
  let c = clouds_look(at + vec3f(0.0, 0.0, F.globe), d, 1e9, 0.02, 0.5, 14, F.tune.y); if (c.through > 0.998) { return vec4f(sky, 1.0); }
  let air = air_look(on_globe(at), d, c.far / F.globe, F.sun, 8, 0.5); return vec4f(sky * c.through + c.light * air.through + air.light * (1.0 - c.through), 1.0);
}
