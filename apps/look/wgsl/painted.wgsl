struct Painted {
  @location(0) colour: vec4f,
  @location(1) normal: vec4f,
  @location(2) more: vec4f,
  @location(3) moved: vec2f,
}

fn paint(s: Surface, kind: f32, now: vec3f, before: vec3f) -> Painted {
  return Painted(vec4f(s.colour, s.open), vec4f(s.normal, s.rough), vec4f(s.through, kind), (now.xy / now.z - before.xy / before.z) * vec2f(0.5, -0.5));
}

