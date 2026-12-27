import { WAYS } from './chance.ts';
import { BEND, CALM, COAST, FINER, LESS, STILL } from './older.ts';

const real = (n: number): string => (Number.isInteger(n) ? `${n}.` : `${n}`);

/**
 * The coasts of older times once more, for a program of the graphics chip, so that the globe has the very shore that is there
 * when one comes down. It gives `inland`: how far inland a spot was, in kilometres, and less than nothing at sea, with bends
 * down to `least`. The spot is told by where it is today, on a ball of 1 with its pole at y and east at -z. `plain` is the same
 * without the bends. The maps are what `farOf` makes, in kilometres, as pictures of one number that are read point by point.
 * For the shore itself `still` is what it is in older.ts, and with less the bends are gone sooner further out, as in lines that follow it.
 *
 * This has to do the same as `hills` in chance.ts, `Smooth` in smooth.ts and `OlderShore` in older.ts.
 */
export const COASTS = `
  uniform sampler2D younger, older; uniform float part, winds, loose;
  const vec3 WAYS[16] = vec3[16](${WAYS.map((w) => `vec3(${w.map(real).join()})`).join()});
  uint on(uint h, int x) { uint m = (h ^ uint(x)) * 0x9e3779b1u; return m ^ (m >> 15); }
  float slope(uint h, int z, vec3 f) { return dot(WAYS[(on(h, z) * 0x85ebca6bu) >> 28], f); }
  float hills(vec3 p, uint seed) {
    ivec3 i = ivec3(floor(p)); vec3 f = p - floor(p), u = f * f * f * (f * (f * 6. - 15.) + 10.); vec2 o = vec2(1., 0.);
    uint a = on(seed, i.x), b = on(seed, i.x + 1), aa = on(a, i.y), ab = on(a, i.y + 1), ba = on(b, i.y), bb = on(b, i.y + 1);
    float low = mix(mix(slope(aa, i.z, f), slope(ba, i.z, f - o.xyy), u.x), mix(slope(ab, i.z, f - o.yxy), slope(bb, i.z, f - o.xxy), u.x), u.y);
    float high = mix(mix(slope(aa, i.z + 1, f - o.yyx), slope(ba, i.z + 1, f - o.xyx), u.x), mix(slope(ab, i.z + 1, f - o.yxx), slope(bb, i.z + 1, f - o.xxx), u.x), u.y);
    return mix(low, high, u.z);
  }
  float spread(sampler2D map, vec2 at) {
    ivec2 n = textureSize(map, 0); vec2 p = at * vec2(n), i = floor(p), u = p - i - .5; float sum = 0.;
    vec2 w[3] = vec2[3](.5 * (.5 - u) * (.5 - u), .75 - u * u, .5 * (.5 + u) * (.5 + u));
    for (int y = 0; y < 3; y++) for (int x = 0; x < 3; x++) sum += w[x].x * w[y].y * texelFetch(map, ivec2((int(i.x) + x - 1 + n.x) % n.x, clamp(int(i.y) + y - 1, 0, n.y - 1)), 0).r;
    return sum;
  }
  float plain(vec3 p) {
    vec2 at = vec2(atan(-p.z, p.x) / 6.283185307 + .5, .5 - atan(p.y, length(p.xz)) / 3.141592654);
    return mix(spread(younger, at), spread(older, at), part);
  }
  float inland(vec3 p, float far, float least, float still) {
    vec3 q = vec3(p.x, -p.z, p.y); float high = loose * winds, s = 6371. / (loose * ${real(BEND)});
    for (int i = 0; i < ${FINER} && high > least; i++) {
      float counts = smoothstep(0., 1., (still - abs(far) / high) * ${real(STILL / (STILL - CALM))} / still); if (counts <= 0.) break;
      far += counts * high * hills(q * s + float(i) * vec3(5.7, -3.1, 9.3), ${COAST}u + uint(i)); high *= ${real(LESS)}; s *= 2.03;
    }
    return far;
  }`;
