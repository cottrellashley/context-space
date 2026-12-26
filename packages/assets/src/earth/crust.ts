import {
  type Cut,
  clamp,
  cross,
  dot,
  ease,
  hills,
  once,
  Rings,
  seeded,
  towards,
  unit,
  type Vec,
} from '@hkp/engine';

const COUNT = 84;

/** The rafts of crust: the globe parted into pieces that fit together, each round a middle of its own. */
export const rafts = once((): Rings => {
  const chance = seeded(411);
  const middles = Array.from({ length: COUNT }, (_, i): Vec => {
    // evenly over the globe along a spiral, and then each moved a little
    const z = 1 - (2 * i + 1) / COUNT;
    const lon = i * 2.39996 + (chance() - 0.5) * 0.35;
    return towards(lon, Math.asin(clamp(z + (chance() - 0.5) * 0.06, -1, 1)));
  });
  const bend = [hills(31), hills(32), hills(33)] as const;
  const rings = new Rings();
  for (const [i, middle] of middles.entries()) {
    let ring = around(middle, 0.6);
    // what is nearer to another middle belongs to that one
    for (const [j, other] of middles.entries()) {
      if (j === i || dot(middle, other) < 0.35) continue;
      ring = cutBy(ring, [middle[0] - other[0], middle[1] - other[1], middle[2] - other[2]]);
    }
    for (const [k, a] of ring.entries()) {
      const b = ring[(k + 1) % ring.length]!;
      const far = Math.acos(clamp(dot(a, b), -1, 1));
      const steps = Math.max(1, Math.round(far / 0.035));
      for (let s = 0; s < steps; s++) {
        const u = s / steps;
        const p: Vec = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
        // Two neighbours have the same edge, and it is bent by the same amount for both.
        const [x, y, z] = bend.map(
          (hill, c) =>
            p[c]! +
            0.05 * hill(p[0] * 5.3, p[1] * 5.3, p[2] * 5.3) +
            0.018 * hill(p[0] * 15, p[1] * 15, p[2] * 15),
        ) as [number, number, number];
        rings.push(...unit([x, y, z]));
      }
    }
    rings.close();
  }
  return rings;
});

/** The corners of a wide ring round a direction. */
function around(middle: Vec, reach: number): Vec[] {
  const side = unit(cross(middle, Math.abs(middle[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
  const up = cross(middle, side);
  return Array.from({ length: 16 }, (_, i): Vec => {
    const a = (i / 16) * 2 * Math.PI;
    const [c, s] = [Math.cos(a) * Math.sin(reach), Math.sin(a) * Math.sin(reach)];
    const far = Math.cos(reach);
    return [
      middle[0] * far + side[0] * c + up[0] * s,
      middle[1] * far + side[1] * c + up[1] * s,
      middle[2] * far + side[2] * c + up[2] * s,
    ];
  });
}

/** What is left of a ring on one side of a great circle (Sutherland and Hodgman, 1974). */
function cutBy(ring: readonly Vec[], side: Vec): Vec[] {
  const left: Vec[] = [];
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length]!;
    const [p, q] = [dot(a, side), dot(b, side)];
    if (p >= 0) left.push(a);
    if (p >= 0 !== q >= 0) {
      const u = p / (p - q);
      left.push(unit([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]));
    }
  }
  return left;
}

/** A number from 0 to 1 for each raft that says when its turn comes. */
const turnOf = (i: number): number => ((i * 37) % COUNT) / COUNT;

/**
 * Lay the rafts out as far as they have formed. They freeze one after another, and before the crust holds some of them crack off
 * and sink again, and others form where they were.
 */
export function layRafts(cut: Cut, eye: Float64Array, crust: number): Cut {
  const rings = rafts();
  cut.clear();
  for (let i = 0; i < rings.count; i++) {
    const turn = turnOf(i);
    let much = ease(crust, turn * 0.55, turn * 0.55 + 0.3);
    // every third one goes down once
    if (i % 3 === 0) {
      const down = 0.42 + 0.3 * turnOf(i + 11);
      much *= 1 - ease(crust, down - 0.1, down) * (1 - ease(crust, down + 0.02, down + 0.2));
    }
    if (much > 0.02) cut.add(rings, eye, i, i + 1, much < 1 ? much * 0.985 : 1);
  }
  return cut;
}
