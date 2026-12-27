
// The planets that are still hot from growing. One that goes round too quickly to be seen is a ring, which its lane shows.
fn spark(i: u32) -> Spark {
  let planet = array(state.first, state.second, state.third, state.fourth)[i];
  let a = planet.y * TAU;
  let wide = 0.0009;
  let light = state.glows[i] * vec3f(1.0, 0.42, 0.16) / (wide * wide);
  return Spark(
    planet.x * vec3f(cos(a), sin(a), 0.0) / state.au,
    wide / state.au,
    light * (1.0 - smoothstep(0.02, 0.1, planet.z)),
  );
}
