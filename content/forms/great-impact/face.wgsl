// The faces of the worlds. Each of the nine balls knows how far the rock reaches from its own middle, in every direction.

fn sides(body: u32) -> u32 { return select(ARM, EARTH, body == 0u); }
fn first_of(body: u32) -> u32 { return select(EARTH * EARTH + (body - 1u) * ARM * ARM, 0u, body == 0u); }

/// The number of a direction. What lies over the edge of the unfolded square is found on the other half of the same edge.
fn tile(body: u32, at: vec2i) -> u32 {
  let n = i32(sides(body));
  var p = at;
  if (p.x < 0 || p.x >= n) { p = vec2i(clamp(p.x, 0, n - 1) + select(1, -1, p.x >= n), n - 1 - p.y); }
  if (p.y < 0 || p.y >= n) { p = vec2i(n - 1 - p.x, clamp(p.y, 0, n - 1) + select(1, -1, p.y >= n)); }
  p = clamp(p, vec2i(0), vec2i(n - 1));
  return first_of(body) + u32(p.y * n + p.x);
}

fn toward_of(body: u32, at: vec2i) -> vec3f {
  let uv = vec2f(at) / f32(sides(body) - 1u) * 2.0 - 1.0;
  // over the edge as well this gives the true direction, because the edge is where the square is folded
  let z = 1.0 - abs(uv.x) - abs(uv.y);
  let q = select((1.0 - abs(uv.yx)) * select(vec2f(-1.0), vec2f(1.0), uv >= vec2f(0.0)), uv, z >= 0.0);
  return normalize(vec3f(q, z));
}

/// How far the rock reaches from the middle of its body, in one direction.
fn reach_of(b: Between, body: u32, i: u32) -> f32 {
  let two = vec2f(f32(skin_list[b.key * TILES + i] & 4095u), f32(skin_list[(b.key + 1u) * TILES + i] & 4095u));
  let far = mix(two.x, two.y, b.part) * 2.0 / 4095.0;
  if (state.hour < 11.5 || far < 0.01) { return far; }
  let d = v_toward(body, i);
  // the Earth bulges, because it turns once in a few hours. The lump becomes as large as the Moon
  let round_ = select(0.2727, 1.0 / length(d / vec3f(1.03, 1.03, 0.94)), body == 0u);
  return mix(far, round_, settled());
}

struct Corner_ { body: u32, at: vec2i }
fn corner_of(index: u32) -> Corner_ {
  let body = select(1u + (index - EARTH * EARTH) / (ARM * ARM), 0u, index < EARTH * EARTH);
  let k = index - first_of(body);
  return Corner_(body, vec2i(i32(k % sides(body)), i32(k / sides(body))));
}

fn place(v: Vertex) -> vec3f {
  let c = corner_of(v.index);
  let b = round_about(state.hour);
  let middle = middle_of(b, c.body);
  let far = reach_of(b, c.body, v.index);
  if (middle.w < 0.5 || far < 0.01) { return GONE; }
  return middle.xyz + v.at * far;
}

/// Which way the face looks, from the corners round it.
fn faces(v: Vertex) -> vec3f {
  let c = corner_of(v.index);
  let b = round_about(state.hour);
  var p: array<vec3f, 4>;
  for (var i = 0; i < 4; i++) {
    let at = c.at + array(vec2i(1, 0), vec2i(-1, 0), vec2i(0, 1), vec2i(0, -1))[i];
    let t = tile(c.body, at);
    p[i] = v_toward(c.body, t) * reach_of(b, c.body, t);
  }
  let n = cross(p[0] - p[1], p[2] - p[3]);
  return normalize(n * select(-1.0, 1.0, dot(n, v.at) > 0.0) + v.at * 1e-9);
}
fn v_toward(body: u32, t: u32) -> vec3f {
  let k = t - first_of(body);
  return toward_of(body, vec2i(i32(k % sides(body)), i32(k / sides(body))));
}

/// Heat, where the rock lay on its own world, and how well that is still known. Smooth between the directions.
fn heard(body: u32, uv: vec2f) -> vec3f {
  let b = round_about(state.hour);
  let n = sides(body);
  let at = uv * f32(n - 1u);
  let low = min(vec2u(at), vec2u(n - 2u));
  let f = at - vec2f(low);
  var sum = vec3f(0.0);
  for (var i = 0u; i < 4u; i++) {
    let o = vec2u(i & 1u, i >> 1u);
    let t = first_of(body) + (low.y + o.y) * n + low.x + o.x;
    let w = mix(1.0 - f, f, vec2f(o));
    let two = array(skin_list[b.key * TILES + t], skin_list[(b.key + 1u) * TILES + t]);
    var s = array<vec3f, 2>();
    for (var j = 0; j < 2; j++) {
      s[j] = vec3f(f32((two[j] >> 12u) & 127u) / 127.0, f32((two[j] >> 19u) & 255u) / 127.5 - 1.0, f32(two[j] >> 27u) / 31.0);
    }
    sum += w.x * w.y * mix(s[0], s[1], b.part);
  }
  return sum;
}

fn surface(at: Point) -> Surface {
  let body = u32(at.colour.r * 255.0 + 0.5);
  let t = heard(body, at.uv);
  let heat = kelvin(t.x);
  var s = plain(mix(vec3f(0.17, 0.15, 0.14), vec3f(0.11, 0.115, 0.125), smoothstep(1.35, 1.5, length(at.at))), at.normal);
  s.rough = 0.95;
  // a glowing haze is thinner to look through at the rim
  let rim = 0.30 + 0.70 * clamp(dot(at.normal, at.toward), 0.0, 1.0);
  s.glow = blackbody(mix(outside(heat), VAPOUR, settled())) * rim;
  // The lines were level when the worlds were whole. The rock carries them, so they show how it was dragged and stirred, until
  // it has melted
  if (t.z > 0.82 && heat < 3000.0) { s.rule = vec2f(t.y, at.at.z) * eye.unit; } else { s.hand = BARE; }
  return s;
}
