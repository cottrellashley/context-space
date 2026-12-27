// How much of the light of the Sun and of the glowing planets gets through the dust between them and the eye.
struct Lamp { col: vec4f, at: vec4f };
@group(1) @binding(0) var vol: texture_3d<f32>;
@group(1) @binding(1) var<storage, read_write> lamps: array<Lamp, 3>;
fn dust(p: vec3f) -> f32 {
  let r = length(p.xy); let u = (log(max(r, 1e-4)) - S.volume.x) / (S.volume.y - S.volume.x); let zh = abs(p.z) / (max(r, 1e-4) * S.disc.z * pow(max(r, 1e-3), S.disc.w));
  if (u <= 0.0 || u >= 1.0 || zh >= TOP) { return 0.0; } return exp2(textureSampleLevel(vol, pol3, vec3f(u, atan2(p.y, p.x) / TAU, zh / TOP), 0.0).x);
}
@compute @workgroup_size(3) fn main(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x; if (i > 2u) { return; }
  var at = vec3f(0.0); var R = S.sun.w; var c = S.sun.rgb / (PI * R * R);
  if (i > 0u) { let p = S.planets[i - 1u]; at = p.pos; R = p.radius; c = vec3f(1.0, 0.42, 0.16) * p.glow / (PI * max(R * R, 1e-12)) * pow(p.r * p.r, S.look.y) * exp(-p.arc * 60.0); }
  let to = at - S.eye.xyz; let far = length(to); var tau = 0.0;
  // steps shorten towards the lamp, where the dust is laid in the thinnest layers
  var last = 0.0; for (var k = 1; k <= 96; k++) { let s = 1.0 - pow(1.0 - f32(k) / 96.0, 2.0); let d = (s - last) * far; tau += dust(S.eye.xyz + to * (s + last) * 0.5) * d; last = s; }
  let E = mix(vec3f(1.0), vec3f(0.62, 1.0, 1.75), S.shape.w);
  lamps[i] = Lamp(vec4f(c * exp(-tau * E * 0.75), 1.0), vec4f(at, R));      // some of what the dust turns aside still comes this way
}
