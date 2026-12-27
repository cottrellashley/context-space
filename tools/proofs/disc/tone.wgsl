// Where a point lies on the page, and what its light looks like there.

/// Across, up and ahead. Divide the first two by the third.
fn on_page(p: vec3f) -> vec3f {
  let d = p - eye.at;
  let w = dot(d, raw[10].xyz);
  let tx = raw[8].xyz / dot(raw[8].xyz, raw[8].xyz);
  let ty = raw[9].xyz / dot(raw[9].xyz, raw[9].xyz);
  return vec3f(dot(d, tx), dot(d, ty), w);
}

/// From true light to the page. The disc is ten thousand times brighter near the star than at its edge, so light is drawn
/// together first: a stop less for about every three.
fn toned(light: vec3f) -> vec3f {
  let v = light * pow(max(grey(light), 1e-12), -0.36) * raw[1].w;
  return clamp(agx(v), vec3f(0.0), vec3f(1.0));
}
/// AgX, after Troy Sobotka, in Benjamin Wrensch's short form, with a little more contrast.
fn agx(v0: vec3f) -> vec3f {
  let m = mat3x3f(0.842479062253094, 0.0423282422610123, 0.0423756549057051, 0.0784335999999992, 0.878468636469772, 0.0784336, 0.0792237451477643, 0.0791661274605434, 0.879142973793104);
  let i = mat3x3f(1.19687900512017, -0.0528968517574562, -0.0529716355144438, -0.0980208811401368, 1.15190312990417, -0.0980434501171241, -0.0990297440797205, -0.0989611768448433, 1.15107367264116);
  var v = m * max(v0, vec3f(0.0));
  v = (clamp(log2(max(v, vec3f(1e-10))), vec3f(-12.47393), vec3f(4.026069)) + 12.47393) / 16.5;
  let x2 = v * v;
  let x4 = x2 * x2;
  v = 15.5 * x4 * x2 - 40.14 * x4 * v + 31.96 * x4 - 6.868 * x2 * v + 0.4298 * x2 + 0.1191 * v - 0.00232;
  v = pow(max(v, vec3f(0.0)), vec3f(1.4));
  let l = grey(v);
  return i * (l + 1.45 * (v - l));
}
/// A pen shows more in the dark than the eye would see.
fn lifted(t: f32) -> f32 { return pow(t, 0.70); }
