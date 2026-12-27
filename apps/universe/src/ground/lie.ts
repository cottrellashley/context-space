import { frameAt, fromLonLat, inFrame, type LonLat, type Tile, toLonLat } from '@hkp/grow';
import type { Mat, Vec } from '@hkp/solid';

export const EARTH = 6.371e6;
/** Where all distances on the ground are measured from, and which ways are east and north there. */
export type Home = ReturnType<typeof frameAt>;
export const homeAt = (at: LonLat): Home => frameAt(fromLonLat(at));
/** A spot on the ground, in metres east and south of there. */
export type At = readonly [east: number, south: number];
/** A tile, and the way from its own flat plane to the ground round home: east, up and south. */
export interface Lies {
  readonly tile: Tile;
  readonly own: Mat;
  readonly off: Vec;
}

/** Where on today's map a spot is. */
export function onMap({ at, east, north }: Home, [x, z]: At): LonLat {
  const p = at.map((v, i) => v + (east[i]! * x - north[i]! * z) / EARTH);
  const l = Math.hypot(...p);
  return toLonLat([p[0]! / l, p[1]! / l, p[2]! / l]);
}
/** Finds out where a tile lies. */
export function lie(home: Home, tile: Tile): Lies {
  const t = homeAt(tile.at);
  const to = (v: Vec): Vec => {
    const d = (a: Vec): number => a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
    return [d(home.east), d(home.at), -d(home.north)];
  };
  const [e, u, n] = [to(t.east), to(t.at), to(t.north)];
  const [x, y, z] = inFrame(home, t.at, EARTH);
  return { tile, own: [e[0], u[0], -n[0], e[1], u[1], -n[1], e[2], u[2], -n[2]], off: [x, z, -y] };
}
