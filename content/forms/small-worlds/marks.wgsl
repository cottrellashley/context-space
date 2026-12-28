// The worlds themselves, as points. One that goes round too quickly to be seen is a ring, which its way shows.

fn spark(i: u32) -> Spark {
  if (i >= WORLDS) { return blow(i - WORLDS); }
  let r = round_of(i, 0.0);
  if (r.heavy <= 0.0) { return Spark(GONE, 0.0, vec3f(0.0)); }
  // a world that was just hit glows
  var hot = 0.0;
  for (var m = 0u; m < MEETS; m++) {
    let one = meet_of(m);
    if (one.world == i) { hot = max(hot, molten(one.ago)); }
  }
  let stone = select(vec3f(1.0, 0.86, 0.66), vec3f(1.0, 1.9, 3.0), i == state.earth);
  let light = mix(stone, embers(hot) * 8.0, hot);
  return shining(place_on(r, 0.0), r.heavy, light * (1.0 - hurry(year_of(r.half))));
}

/// Where two have just met, while the years run past too quickly to follow them.
fn blow(m: u32) -> Spark {
  let one = meet_of(m);
  let hot = molten(one.ago) * hurry(year_of(length(one.at)));
  if (hot <= 0.003) { return Spark(GONE, 0.0, vec3f(0.0)); }
  return shining(one.at, one.heavy, embers(hot) * 30.0 * hot * hot);
}

/// A world is far too small to be seen from here. So its light is that of a star which is as bright as the world is large.
fn shining(at: vec3f, heavy: f32, light: vec3f) -> Spark {
  let radius = 4.26e-5 * pow(heavy, 1.0 / 3.0);
  // from close by it is a ball, and that is drawn by what tells of the blow
  let wide = now.across * state.au;
  let far = eased(0.0, 1.0, state.clear) * eased(0.006, 0.02, wide) * pow(min(wide / 2.0, 1.0), 1.5);
  return Spark(at / state.au, radius / state.au, light * 3e6 * far);
}
