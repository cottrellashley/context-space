import { clamp, seeded } from '@hkp/engine';
import type { Point } from './ground.ts';

/** One line of the flow, in parts of the mind across and down. */
export type Stream = readonly Point[];
/**
 * The flow in the mind. It runs from each subject to those that lean on it, so the lines gather where much is built on
 * much else. `far` is how many times wider the mind is than high.
 */
export function streamsOf(links: readonly (readonly [Point, Point])[], far: number): readonly Stream[] {
  const way = (x: number, y: number): Point => {
    let [vx, vy] = [0.16, 0.05];
    for (const [a, b] of links) {
      const [dx, dy] = [(b[0] - a[0]) * far, b[1] - a[1]];
      const long = Math.hypot(dx, dy) || 1;
      const t = clamp((((x - a[0]) * far * dx + (y - a[1]) * dy) / long / long) as number);
      const [ox, oy] = [(x - a[0]) * far - dx * t, y - a[1] - dy * t];
      const w = Math.exp(-(ox * ox + oy * oy) / 0.022) / long;
      vx += dx * w;
      vy += dy * w;
    }
    const l = Math.hypot(vx, vy) || 1;
    return [vx / l / far, vy / l];
  };
  const random = seeded(5);
  const taken: Point[] = [];
  const apart = 0.052;
  const free = (p: Point, near: number): boolean =>
    taken.every((q) => Math.hypot((p[0] - q[0]) * far, p[1] - q[1]) > near);
  const out: Stream[] = [];
  const step = 0.016;
  for (let n = 0; n < 420; n++) {
    const from: Point = [random(), random()];
    if (!free(from, apart)) continue;
    const run = (sign: number): Point[] => {
      const line: Point[] = [];
      let [x, y] = from;
      for (let i = 0; i < 46; i++) {
        const [u, v] = way(x, y);
        [x, y] = [x + u * step * sign, y + v * step * sign];
        if (x < 0.008 || x > 0.992 || y < 0.012 || y > 0.988 || !free([x, y], apart * 0.62)) break;
        line.push([x, y]);
      }
      return line;
    };
    const line = [...run(-1).reverse(), from, ...run(1)];
    if (line.length < 9) continue;
    out.push(line);
    taken.push(...line);
  }
  return out;
}
