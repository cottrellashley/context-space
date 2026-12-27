import type { Vec } from './cells.ts';
import { mix, seedOf, sloped } from './chance.ts';

/**
 * Mountains as rain and ice have cut them: long crests with spurs, and gullies that run down the slopes, with smaller ones on
 * the sides of those. First there is the large shape. Then each sort of gully is laid along whatever slope there is so far, so
 * that they branch like real ones, and the steeper the slope the deeper they are.
 */
/** From one massif to the next, in metres, and how much there is of it, of the crests on it and of the hills on those. */
const [MASSIF, BROAD, CREST, HILL] = [17_000, 0.9, 0.9, 0.2];
/** The widest gullies are so far apart, in metres. There are so many sorts, each half as wide as the one before, and so deep. */
const [GULLY, SORTS, BITE] = [3200, 6, 1.1];
/** A crest is a little round on top. On average it takes away so much. */
const [ROUND, LESS] = [0.004, 0.24];
/** What all of it comes to on average, and how far it spreads round that. */
const [MEAN, SPREAD] = [0.0037, 0.289];
const [LARGE, SMALL] = [seedOf('massif'), seedOf('gully')];
/** Each gully belongs to a spot, and reaches so far round it, against how far they are apart. */
const REACH = 1.6;

/** How much of something that is so wide can be seen on a net with such cells, from 0 to 1. */
const seen = (wide: number, cell: number): number =>
  cell ? Math.min(1, Math.max(0, wide / cell / 2 - 1)) : 1;
/** The height and the slope of smooth chance, one after the other. */
const out = new Float64Array(4);

/**
 * The spots round the cube of chance that was asked for last, for each sort of gully: where each is and where its gully lies.
 * One point of a net after another falls into the same cube, so they are worked out once for many points.
 */
const ROUND_IT = 27;
const spots = Array.from({ length: SORTS }, () => ({
  u: Number.NaN,
  v: Number.NaN,
  w: Number.NaN,
  at: new Float64Array(ROUND_IT * 4),
}));
function spotsOf(i: number, u: number, v: number, w: number): Float64Array {
  const held = spots[i]!;
  if (held.u === u && held.v === v && held.w === w) return held.at;
  [held.u, held.v, held.w] = [u, v, w];
  let n = 0;
  for (let a = u - 1; a < u + 2; a++) {
    for (let b = v - 1; b < v + 2; b++) {
      for (let d = w - 1; d < w + 2; d++) {
        const own = mix(a, b, d, SMALL + i);
        held.at[n++] = a + (own & 1023) / 1023;
        held.at[n++] = b + ((own >>> 10) & 1023) / 1023;
        held.at[n++] = d + ((own >>> 20) & 1023) / 1023;
        held.at[n++] = (own >>> 26) / 64;
      }
    }
  }
  return held.at;
}
/** The sine of so many whole turns, for no more than a quarter of one. */
const sine = (t: number): number => {
  const s = t * t;
  return t * (6.283185307 + s * (-41.3417022 + s * (81.6052493 + s * (-76.7058597 + s * 42.0586939))));
};
/** The cosine of any number of turns. It is the same on every machine, and takes a fraction of the time. */
const cosine = (t: number): number => sine(0.25 - Math.abs(t - Math.floor(t + 0.5)));

/**
 * How far the last spot was worked out in full. It is often asked for twice, once for a net and once exactly, and only the
 * finest gullies are not the same in both.
 */
const last = { p: undefined as Vec | undefined, radius: 0, sorts: 0, high: 0, x: 0, y: 0, z: 0 };

/** How high it is at a spot of the Earth, as so many times the usual spread from the mean. */
export function mountains(p: Vec, radius: number, cell: number): number {
  const [nx, ny, nz] = p;
  const x = nx * radius;
  const y = ny * radius;
  const z = nz * radius;
  let high = 0;
  let gx = 0;
  let gy = 0;
  let gz = 0;
  let from = 0;
  // the finest of those that were kept has to be there in full on this net too
  const again = last.p === p && last.radius === radius && seen(GULLY / 2 ** (last.sorts - 1), cell) === 1;
  if (again) {
    high = last.high;
    gx = last.x;
    gy = last.y;
    gz = last.z;
    from = last.sorts;
  } else {
    last.p = undefined;
    for (let i = 0; i < 3; i++) {
      const wide = MASSIF / 2.03 ** i;
      const part = seen(wide, cell);
      if (!part) break;
      sloped(x / wide + i * 5.3, y / wide - i * 3.7, z / wide + i * 8.1, LARGE + i, out);
      const by = out[0]!;
      let much = i ? HILL : BROAD;
      if (i === 1) {
        const r = Math.sqrt(by * by + ROUND);
        high += CREST * (LESS - r) * part;
        much = (-CREST * by) / r;
      } else high += much * by * part;
      gx += (much * out[1]! * part) / wide;
      gy += (much * out[2]! * part) / wide;
      gz += (much * out[3]! * part) / wide;
    }
  }
  for (let i = from, wide = GULLY / 2 ** from; i < SORTS; i++, wide /= 2) {
    const part = seen(wide, cell);
    if (!part) break;
    // which way it goes down here, and how steeply
    const up = gx * nx + gy * ny + gz * nz;
    gx -= up * nx;
    gy -= up * ny;
    gz -= up * nz;
    const steep = Math.sqrt(gx * gx + gy * gy + gz * gz);
    if (steep < 1e-12) break;
    const ax = (ny * gz - nz * gy) / steep;
    const ay = (nz * gx - nx * gz) / steep;
    const az = (nx * gy - ny * gx) / steep;
    // what the spots round it say about where the next gully is, across the slope
    const u = x / wide + i * 3.1;
    const v = y / wide - i * 7.7;
    const w = z / wide + i * 1.9;
    const at = spotsOf(i, Math.floor(u), Math.floor(v), Math.floor(w));
    let c = 0;
    let s = 0;
    let all = 0;
    for (let k = 0; k < ROUND_IT * 4; k += 4) {
      const du = u - at[k]!;
      const dv = v - at[k + 1]!;
      const dw = w - at[k + 2]!;
      const off = 1 - (du * du + dv * dv + dw * dw) / REACH;
      if (off < 0) continue;
      const by = off * off * off;
      const turns = du * ax + dv * ay + dw * az + at[k + 3]!;
      c += by * cosine(turns);
      s += by * cosine(turns - 0.25);
      all += by;
    }
    if (all) {
      // where they do not agree there is none
      const long = Math.max(Math.sqrt(c * c + s * s), all * 0.35);
      const deep = (BITE * steep * wide * part) / (2 * Math.PI);
      high += (deep * c) / long;
      const turn = (-BITE * steep * part * s) / long;
      gx += turn * ax;
      gy += turn * ay;
      gz += turn * az;
    }
    if (part < 1) continue;
    last.p = p;
    last.radius = radius;
    last.sorts = i + 1;
    last.high = high;
    last.x = gx;
    last.y = gy;
    last.z = gz;
  }
  return (high - MEAN) / SPREAD;
}
