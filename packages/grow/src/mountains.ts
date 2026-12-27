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

/** How high it is at a spot of the Earth, as so many times the usual spread from the mean. */
export function mountains(p: Vec, radius: number, cell: number): number {
  const [nx, ny, nz] = p;
  const [x, y, z] = [nx * radius, ny * radius, nz * radius];
  let [high, gx, gy, gz] = [0, 0, 0, 0];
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
  for (let i = 0, wide = GULLY; i < SORTS; i++, wide /= 2) {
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
    const [u, v, w] = [x / wide + i * 3.1, y / wide - i * 7.7, z / wide + i * 1.9];
    const [iu, iv, iw] = [Math.floor(u), Math.floor(v), Math.floor(w)];
    let [c, s, all] = [0, 0, 0];
    for (let a = -1; a < 2; a++) {
      for (let b = -1; b < 2; b++) {
        for (let d = -1; d < 2; d++) {
          const own = mix(iu + a, iv + b, iw + d, SMALL + i);
          const du = u - iu - a - (own & 1023) / 1023;
          const dv = v - iv - b - ((own >>> 10) & 1023) / 1023;
          const dw = w - iw - d - ((own >>> 20) & 1023) / 1023;
          const off = (du * du + dv * dv + dw * dw) / REACH;
          if (off > 1) continue;
          const by = (1 - off) ** 3;
          const at = 2 * Math.PI * (du * ax + dv * ay + dw * az + (own >>> 26) / 64);
          c += by * Math.cos(at);
          s += by * Math.sin(at);
          all += by;
        }
      }
    }
    if (!all) continue;
    // where they do not agree there is none
    const long = Math.max(Math.sqrt(c * c + s * s), all * 0.35);
    const deep = (BITE * steep * wide * part) / (2 * Math.PI);
    high += (deep * c) / long;
    const turn = (-BITE * steep * part * s) / long;
    gx += turn * ax;
    gy += turn * ay;
    gz += turn * az;
  }
  return (high - MEAN) / SPREAD;
}
