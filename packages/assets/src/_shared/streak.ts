import { cross, type Globe, type Sheet, unit, type Vec } from '@hkp/engine';

/** So many pieces make up a streak, so that it can bend with the ground. */
const PIECES = 5;
const xs = new Float64Array(PIECES + 1);
const ys = new Float64Array(PIECES + 1);

/** A place of a globe with a way north and a way east from it, for what runs out from it over the ground. */
export interface Compass {
  readonly middle: Vec;
  readonly north: Vec;
  readonly east: Vec;
}

export function compass(middle: Vec): Compass {
  const east = unit(cross(Math.abs(middle[2]) < 0.999 ? [0, 0, 1] : [0, 1, 0], middle));
  return { middle, east, north: cross(middle, east) };
}

/**
 * A stroke that runs over the ground away from a place: thickest a little way out from where it begins, and coming to a point where
 * it ends. `way` is a turn from north by east, `from` and `end` are how far out it goes, as angles, and `half` is half its width, in
 * the units of the page. What lies behind the edge of the globe is left out.
 */
export function streak(
  to: Sheet,
  globe: Globe,
  { middle, north, east }: Compass,
  way: number,
  from: number,
  end: number,
  half: number,
): void {
  if (end <= from) return;
  const m = globe.eye;
  const [c, s] = [Math.cos(way), Math.sin(way)];
  const dx = north[0] * c + east[0] * s;
  const dy = north[1] * c + east[1] * s;
  const dz = north[2] * c + east[2] * s;
  let count = 0;
  for (let i = 0; i <= PIECES; i++) {
    const far = from + ((end - from) * i) / PIECES;
    const [p, q] = [Math.sin(far), Math.cos(far)];
    const a = middle[0] * q + dx * p;
    const b = middle[1] * q + dy * p;
    const d = middle[2] * q + dz * p;
    const z = m[6]! * a + m[7]! * b + m[8]! * d;
    if (z < 0.015) break;
    globe.lay(m[0]! * a + m[1]! * b + m[2]! * d, m[3]! * a + m[4]! * b + m[5]! * d, z);
    xs[count] = globe.x;
    ys[count] = globe.y;
    count++;
  }
  if (count < 2) return;
  const tip = count - 1;
  // up one side of it and down the other
  for (let i = 0; i <= tip; i++) edge(to, i, tip, half * swell(i / PIECES), i === 0);
  for (let i = tip - 1; i >= 0; i--) edge(to, i, tip, -half * swell(i / PIECES), false);
}

const swell = (u: number): number => (u < 0.2 ? 0.55 + 2.25 * u : 1.25 * (1 - u));

function edge(to: Sheet, i: number, tip: number, side: number, lift: boolean): void {
  const a = Math.max(0, i - 1);
  const b = Math.min(tip, i + 1);
  const wx = xs[b]! - xs[a]!;
  const wy = ys[b]! - ys[a]!;
  const long = Math.hypot(wx, wy) || 1;
  const x = xs[i]! - (wy / long) * side;
  const y = ys[i]! + (wx / long) * side;
  if (lift) to.moveTo(x, y);
  else to.lineTo(x, y);
}
