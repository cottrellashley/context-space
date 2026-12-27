// Who throws a shadow, and where to. The shadows are drawn in four ranges, from close by to far off. Each thing goes only into the
// ranges that its own shadow can fall into, and only if that shadow can fall into the picture at all.
import { bool, max, min, select, uint, vec3, vec4 } from 'three/tsl';

export const RANGES = 4;
/** The ranges for something at `p` with a radius `r`, whose top is `high` over the ground: one bit for each. */
export const ranges = (u, p, r, high) => {
  const far = vec3(u.sun).mul(high.div(u.sun.y.max(0.12)).negate()).toVar(), q = p.add(far).toVar(), a = p.sub(u.eye.xyz).dot(u.ahead).toVar(), b = q.sub(u.eye.xyz).dot(u.ahead).toVar(), lo = min(a, b).sub(r).toVar(), hi = max(a, b).add(r).toVar();
  let there = bool(true); for (let j = 0; j < 4; j++) { const P = u.planes.element(j); there = there.and(max(P.dot(vec4(p, 1)), P.dot(vec4(q, 1))).greaterThan(r.negate())); }
  let bits = uint(0); for (let i = 0; i < RANGES; i++) { const g = u.ranges.element(i); bits = bits.bitOr(select(hi.greaterThan(g.x).and(lo.lessThan(g.y)), uint(1 << i), uint(0))); }
  return select(there, bits, uint(0));
};
