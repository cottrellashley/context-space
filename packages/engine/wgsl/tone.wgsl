// What the pens share: the tone of the dark page, and the way to the screen.

/// Brings any brightness into what a screen can show, and keeps the colours true. AgX by Troy Sobotka, with the curve
/// fitted by Benjamin Wrensch, and a little more contrast.
fn shown(c: vec3f) -> vec3f {
  let into_ = mat3x3f(0.842479062, 0.042328242, 0.042375655, 0.0784336, 0.878468636, 0.0784336, 0.079223745, 0.079166127, 0.879142974);
  let back = mat3x3f(1.196879005, -0.052896852, -0.052971636, -0.098020881, 1.15190313, -0.09804345, -0.099029744, -0.098961177, 1.151073673);
  let x = clamp((log2(max(into_ * c, vec3f(1e-10))) + 12.47393) / 16.5, vec3f(0.0), vec3f(1.0));
  let x2 = x * x;
  let x4 = x2 * x2;
  var v = 15.5 * x4 * x2 - 40.14 * x4 * x + 31.96 * x4 - 6.868 * x2 * x + 0.4298 * x2 + 0.1191 * x - 0.00232;
  v = pow(max(v, vec3f(0.0)), vec3f(1.22));
  v = mix(vec3f(grey(v)), v, 1.18);
  return max(back * v, vec3f(0.0));
}

/// Light as the dark page shows it. A disc of dust is ten thousand times brighter near its star than at its edge, so light is
/// drawn together first: a stop less for about every three.
fn drawn_together(light: vec3f) -> vec3f {
  return shown(light * pow(max(grey(light), 1e-12), -0.36) * room.exposure);
}
/// A pen shows more in the dark than the eye would see.
fn lifted(t: f32) -> f32 { return pow(clamp(t, 0.0, 1.0), 0.70); }
/// Whether a colour is warm, 0 to 1.
fn warm_of(c: vec3f) -> f32 { return smoothstep(0.44, 0.66, c.r / max(c.r + c.b, 0.01)); }

/// The colour of a line or a dot, and how hard the pen is pressed, 0 to 1, for a light.
fn inked(light: vec3f) -> vec4f {
  let c = drawn_together(light);
  let press = smoothstep(0.03, 0.85, lifted(grey(c)));
  let hue = mix(vec3f(0.62, 0.86, 1.0), vec3f(1.0, 0.56, 0.22), warm_of(c));
  return vec4f(mix(hue, vec3f(1.0, 0.93, 0.78), 0.65 * pow(press, 4.0)) * (0.30 + 0.70 * press), press);
}
