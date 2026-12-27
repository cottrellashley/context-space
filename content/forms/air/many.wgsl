/// Light that has been scattered more than once. It is nearly the same in all directions, so one number for each colour
/// is enough at each height, for each height of the Sun.
fn fill(at: vec3u) -> vec4f {
  let mu_sun = sun_from(outset(at.x, 32.0));
  let r = state.radius + 0.01 + pow(outset(at.y, 32.0), 2.0) * (state.high - 0.02);
  let sun = vec3f(sqrt(max(0.0, 1.0 - mu_sun * mu_sun)), 0.0, mu_sun);
  var second = vec3f(0.0); var again = vec3f(0.0);
  const D = 8;
  for (var a = 0; a < D; a++) { for (var b = 0; b < D; b++) {
    let z = 1.0 - 2.0 * (f32(a) + 0.5) / f32(D); let p = 2.0 * PI_AIR * (f32(b) + 0.5) / f32(D); let s = sqrt(1.0 - z * z);
    let w = vec3f(s * cos(p), s * sin(p), z);
    let ground = air_meet(r, w.z, state.radius); let hits = ground.x > 0.0;
    let far = select(air_meet(r, w.z, air_top()).y, ground.x, hits);
    var through = vec3f(1.0); var one = vec3f(0.0); var full = vec3f(0.0);
    const N = 20;
    for (var i = 0; i < N; i++) {
      let dt = far / f32(N); let t = (f32(i) + 0.5) * dt;
      let q = vec3f(0.0, 0.0, r) + w * t; let rq = length(q); let m = air_mix(rq - state.radius);
      let here = exp(-m.lost * dt); let gone = (1.0 - here) / max(m.lost, vec3f(1e-9)); let scat = m.gas + m.haze;
      one += through * scat * air_left(rq, dot(q, sun) / rq) * gone / (4.0 * PI_AIR);
      full += through * scat * gone;
      through *= here;
    }
    if (hits) {
      let q = vec3f(0.0, 0.0, r) + w * far; let up = normalize(q); let m = dot(up, sun);
      one += through * state.ground * max(m, 0.0) * air_left(state.radius, m) / PI_AIR;
    }
    second += one / f32(D * D); again += full / f32(D * D);
  } }
  return vec4f(second / max(vec3f(0.02), 1.0 - again), 1.0);
}
