
// How much dust lies between each spot and the star. The star is at the middle, so its light runs along lines of one
// slope, and the sum along such a line gives every shadow in the disc. The first round looks at each ring by itself.
// Then each round adds what twice as many rings before it hold, so seven rounds go all the way through 128 rings.
//
// On the way, x is all the dust up to the far side of the ring, and y is what the ring itself holds. The last round leaves
// the logarithm of the dust up to the middle of the ring. It is close to a straight line between two heights, so a few
// heights are enough.

const CELLS: vec3f = vec3f(256.0, 24.0, 128.0);

fn fill(at: vec3u) -> vec4f {
  let p = (vec3f(at) + 0.5) / CELLS;
  if (lap == 0u) {
    let slope = HIGHEST * p.y * sqrt(p.y);
    let wide = 1.0 / CELLS.z;
    var sum = 0.0;
    for (var k = -1.0; k <= 1.0; k += 1.0) {
      let c = column(vec2f(p.x, inside(p.z + k * wide / 3.0, 384.0)));
      let x = slope / c.z;
      sum += c.x / c.z * (0.39894228 * exp(-0.5 * x * x) + THIN * exp(-0.7 * x));
    }
    let own = sum / 3.0 * wide * REACH * sqrt(1.0 + slope * slope);
    return vec4f(min(own, 6e4), min(own, 6e4), 0.0, 0.0);
  }
  let here = shade_last(p);
  let back = 1u << (lap - 1u);
  var all = here.x;
  if (at.z >= back) { all += shade_last(vec3f(p.xy, p.z - f32(back) / CELLS.z)).x; }
  if (lap == 7u) { return vec4f(log(max(all - 0.5 * here.y, 1e-9)), 0.0, 0.0, 0.0); }
  return vec4f(min(all, 6e4), here.y, 0.0, 0.0);
}
