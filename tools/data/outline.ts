import type { Rings } from './rows.ts';

const RAD = Math.PI / 180;
/** Square metres on a round Earth inside a ring of longitudes and latitudes, less than 0 if it runs the other way. */
function ringArea(ring: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    sum += (ring[j]! - ring[i]!) * RAD * (2 + Math.sin(ring[i + 1]! * RAD) + Math.sin(ring[j + 1]! * RAD));
  }
  return (sum * 6371008.8 ** 2) / 2;
}

/** The middle of the largest ring, and the radius of a circle that is as large as all of the land inside. */
export function middleOf(rings: Rings): {
  readonly lon: number;
  readonly lat: number;
  readonly radius: number;
} {
  const areas = rings.map(ringArea);
  const largest = areas.reduce((best, a, i) => (Math.abs(a) > Math.abs(areas[best]!) ? i : best), 0);
  const ring = rings[largest]!;
  let [x, y, sum] = [0, 0, 0];
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length;
    const cross = ring[i]! * ring[j + 1]! - ring[j]! * ring[i + 1]!;
    x += (ring[i]! + ring[j]!) * cross;
    y += (ring[i + 1]! + ring[j + 1]!) * cross;
    sum += cross;
  }
  const [lon, lat] = sum ? [x / (3 * sum), y / (3 * sum)] : [ring[0]!, ring[1]!];
  // holes run the other way round, so they take themselves off
  const land = Math.abs(areas.reduce((a, b) => a + b * Math.sign(areas[largest]!), 0));
  return { lon, lat, radius: Math.sqrt(land / Math.PI) };
}

/** Leaves out points that lie closer than `fine` degrees to the line without them. */
export function simpler(ring: readonly number[], fine: number): number[] {
  const n = ring.length / 2;
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const go = (a: number, b: number): void => {
    let [far, at] = [fine, -1];
    const [ax, ay] = [ring[a * 2]!, ring[a * 2 + 1]!];
    const [dx, dy] = [ring[b * 2]! - ax, ring[b * 2 + 1]! - ay];
    const long = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) {
      const [px, py] = [ring[i * 2]! - ax, ring[i * 2 + 1]! - ay];
      const d = long ? Math.abs(px * dy - py * dx) / long : Math.hypot(px, py);
      if (d > far) [far, at] = [d, i];
    }
    if (at < 0) return;
    keep[at] = 1;
    go(a, at);
    go(at, b);
  };
  // a ring begins where it ends, so it is taken in two halves
  const half = n >> 1;
  keep[half] = 1;
  go(0, half);
  go(half, n - 1);
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(round(ring[i * 2]!), round(ring[i * 2 + 1]!));
  return out;
}
const round = (v: number): number => Math.round(v * 1e4) / 1e4;

/** An outline for keeping: no finer than a five-hundredth of its width, and without specks. */
export function outlineOf(rings: Rings, radius: number): number[][] {
  const fine = (radius / 111000) * 0.004;
  return rings
    .map((r) => simpler(r, fine))
    .filter((r) => r.length >= 8 && Math.abs(ringArea(r)) > (radius * 0.02) ** 2);
}
