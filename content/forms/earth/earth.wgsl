// What the ground is made of. The satellite says what colour a place is, ten metres at a time. Everything finer grows
// here from the lie of the land: bare rock where it is steep, earth and stones where it is not.

struct Rough { slope: vec3f, high: f32 }

/// Bumps of all sizes from `size` down to what a pixel can show, each `keep` times as high as the one before. Each size is
/// turned against the last, so that no grain runs one way.
fn grain(p: vec3f, size: f32, keep: f32, step: f32, count: i32) -> Rough {
  var turns = mat3x3f(1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0); let q = p / size; var s = size; var a = 1.0; var o = Rough(vec3f(0.0), 0.0);
  for (var i = 0; i < count; i++) {
    let much = seen_at(s, step); if (much <= 0.0) { break; }
    let b = bumps(turns * q + f32(i) * vec3f(17.3, 5.1, 11.9), FAR_ROUND); o.slope += (b.xyz * turns) * (s / size) * a * much; o.high += b.w * a * much;
    turns = TWIST * turns; s *= 0.5; a *= keep;
  }
  return o;
}

/// `modern` is how much of what people have built in our own time is there, 0 to 1.
fn ground(at: Ground, q: vec2f, dx: vec2f, dy: vec2f, modern: f32) -> Surface {
  let land = land_at(q, dx, dy);
  var n = turn(q, land.slope);
  let flat = dot(n, at.up);
  let p = at.metres;
  // built ground: pale dust and roofs, only once it is there
  var colour = mix(land.colour, vec3f(0.36, 0.33, 0.29), land.built * 0.7 * modern);
  var open = land.open; var rough = 0.92;
  let near = eased(900.0, 60.0, at.step * 1800.0);
  // the green of the picture is the shrubs, which stand there by themselves. Under them is earth and dead leaves
  colour = mix(colour, vec3f(0.150, 0.112, 0.078), clamp(land.green * 1.7, 0.0, 0.92) * eased(700.0, 300.0, at.step * 1800.0));
  if (near > 0.0 && at.height > -30.0) {
    let wide = grain(p, 7.0, 0.62, at.step, 4);
    let steep = eased(0.90, 0.62, flat + wide.high * 0.16) ;
    let shore = eased(5.0, 1.2, at.height + wide.high * 2.0);
    let rock = clamp(max(steep, shore) * (1.0 - 0.75 * land.green), 0.0, 1.0);
    // rock: beds that lean, broken across, with a rough face
    let bed = dot(p, normalize(vec3f(0.18, 0.32, 1.0)));
    let fine = grain(p * vec3f(1.0, 1.0, 1.7), 1.3, 0.66, at.step, 8);
    let beds = bumps(vec3f(bed * 2.3 + wide.high * 0.6, p.x * 0.06, p.y * 0.06), FAR_ROUND);
    let split = cells(p * vec3f(0.55, 0.55, 1.1) + fine.slope * 0.05); let crack = eased(0.09, 0.0, split.next - split.near) * seen_at(0.5, at.step) * eased(-0.1, 0.35, wide.high + fine.high * 0.5);
    let stony = cells(p * 5.5 + wide.slope * 0.4); let stones = eased(0.40, 0.24, stony.near / (0.35 + stony.own.z)) * seen_at(0.18, at.step) * eased(0.55, 0.9, stony.own.x) * eased(-0.05, 0.4, wide.high + 0.1);
    let small = grain(p, 0.35, 0.6, at.step, 6);
    // gravel, and the grit between it
    let grit = cells(p * 21.0 + small.slope * 0.2); let gravel = eased(0.46, 0.20, grit.near / (0.45 + 0.8 * grit.own.y)) * seen_at(0.05, at.step) * eased(0.25, 0.75, grit.own.x + 0.5 * wide.high);
    // colours turn round the one that the satellite saw
    let warm = vec3f(1.16, 0.99, 0.78); let cool = vec3f(0.95, 1.0, 1.04);
    var of_rock = colour * mix(warm, cool, eased(-0.25, 0.35, beds.w + wide.high * 0.5)) * (1.12 + 0.5 * fine.high + 0.25 * beds.w) * (1.0 - 0.55 * crack);
    of_rock = mix(of_rock, of_rock * vec3f(0.50, 0.46, 0.40), eased(2.2, 0.4, at.height + wide.high) );            // wet and dark by the water
    var of_earth = colour * (1.0 + 0.35 * small.high + 0.2 * wide.high) * mix(vec3f(1.0), vec3f(1.12, 1.0, 0.86), 0.5 + wide.high);
    of_earth = mix(of_earth, vec3f(0.42, 0.38, 0.32) * (0.75 + 0.5 * stony.own.y), stones * 0.8);
    of_earth *= mix(1.0, mix(0.62, 1.55, grit.own.z), gravel * 0.8);
    colour = mix(colour, mix(of_earth, of_rock, rock), near);
    let bend = mix(small.slope * 0.20 + stony.toward * stones * 1.6 + grit.toward * gravel * 1.1, fine.slope * 0.55 + vec3f(0.0, 0.0, 1.0) * beds.x * 0.25 + (split.toward) * crack * 0.8, rock) * near;
    n = normalize(n - (bend - at.up * dot(bend, at.up)) );
    open *= mix(1.0, mix(clamp(0.92 + 0.45 * small.high, 0.4, 1.0), clamp(0.9 + 0.55 * fine.high, 0.35, 1.0) * (1.0 - 0.6 * crack), rock), near);
    rough = mix(0.95, mix(0.82, 0.35, eased(1.6, 0.2, at.height + wide.high)), rock * near);
  }
  var s = plain(max(colour, vec3f(0.004)), n); s.rough = rough; s.open = clamp(open, 0.05, 1.0);
  return s;
}
