
// How the dust goes round the star: on the face of the disc, faster near the middle.

fn path(bit: Bit, after: f32) -> Way {
  let u = bit.at.x;
  let r = far_at(u);
  let round_ = bit.at.y + after * pow(r, -1.5);
  // lines draw together on the crests, and along the marks of the planets, as the flow itself does
  let e = 1.5 / 192.0;
  let leans = (face(vec2f(round_, inside(u + e, 192.0))).x - face(vec2f(round_, inside(u - e, 192.0))).x) / (2.0 * e * REACH);
  let v = u + clamp(leans * 0.05, -0.05, 0.05) / REACH;
  let far = far_at(v);
  let f = face(vec2f(round_, inside(v, 192.0)));
  // on the side that the eye sees, with some on the other when the disc is seen from its edge
  let steep = abs(to_eye(vec3f(0.0)).z);
  let up = select(-1.0, 1.0, to_eye(vec3f(0.0)).z >= 0.0);
  let side = up * select(1.0, -1.0, bit.chance.x < 0.45 * smoothstep(0.35, 0.05, steep));
  let lifted = select(1.0, 1.0 + 0.8 * bit.chance.y, bit.chance.z < 0.25);
  let a = round_ * TAU;
  let at = vec3f(far * cos(a), far * sin(a), f.x * far * side * lifted);
  return Way(at / state.au, smoothstep(0.02, 0.2, f.y) * smoothstep(1.0, 0.98, u), vec3f(0.0));
}

/// As long as it takes to go three strokes of this size, so that what goes round quicker inside is not wound up.
fn stay(bit: Bit) -> f32 {
  return 0.75 * exp2(-f32(bit.level)) * pow(far_at(bit.at.x), 1.5);
}
