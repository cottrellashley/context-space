// Where the star and the sparks are. How much of their light comes through is worked out next.
struct Lit { at: vec3f, radius: f32, light: vec3f, through: f32 }
@group(1) @binding(0) var<storage, read_write> lamps_out: array<Lit, 5>;
@compute @workgroup_size(5) fn sparks(@builtin(global_invocation_id) id: vec3u) {
  begin();
  var s = Spark(lamp.at, lamp.radius, vec3f(1.0));
  if (id.x > 0u) { s = spark(id.x - 1u); }
  lamps_out[id.x] = Lit(s.at, s.radius, s.light, 0.0);
}
