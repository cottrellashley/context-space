/**
 * The page around one place, in metres. The rule of the page itself, its angle and the addresses of its squares, is in
 * the contract. Here it is only told for the baker and the shader.
 */
import build from '../../../build.json' with { type: 'json' };
import { leanOf, onPlan, slantOf, wideAt } from '../../../packages/contract/src/page.ts';

/** The one angle comes from the build. For another angle that file is changed, and everything is baked again. */
export const SLANT = slantOf(build.angle);
/** How much higher on the page a thing is for each metre of its height. */
export const RISE = SLANT * leanOf(build.angle);

/** Dots in the picture of one square, and how many more lie around it so that neighbours join. */
export const WIDE = 512;
export const TALL = 360;
export const EDGE = 2;
export const FULL = [WIDE + 2 * EDGE, TALL + 2 * EDGE] as const;

const EARTH = 6_371_000;

export interface Place {
  lon: number;
  lat: number;
}

/** How many metres at the place one side of a square of this level is. */
export const side = (p: Place, level: number) => wideAt(p.lat, EARTH) / 2 ** level;

/** How many metres one dot of a level covers. */
export const dot = (p: Place, level: number) => side(p, level) / WIDE;

/** The western and northern edge of a square, in metres of the plan from the place. */
export function corner(p: Place, level: number, x: number, y: number): [number, number] {
  const [mx, my] = onPlan(p.lon, p.lat);
  const s = side(p, 0);
  return [(x / 2 ** level - mx) * s, (my - y / 2 ** level) * s];
}

/** The square that a spot of the plan lies in. The numbers after the point say where in it. */
export function squareOf(p: Place, level: number, east: number, north: number): [number, number] {
  const [mx, my] = onPlan(p.lon, p.lat);
  const s = side(p, 0);
  return [(mx + east / s) * 2 ** level, (my - north / s) * 2 ** level];
}

/** The same for the shader. `BEND` is how much the plan grows to the north, for each metre. */
export const words = (p: Place) => `
const SLANT = ${SLANT};
const RISE = ${RISE};
const BEND = ${Math.tan((p.lat * Math.PI) / 180) / EARTH};

/// From metres east, north and up beside the place to the page. The last number is larger for what is nearer to the eye.
fn on_page(p: vec3f) -> vec3f {
  let x = p.x + p.x * p.y * BEND; let y = p.y + (p.y * p.y - p.x * p.x) * 0.5 * BEND; let h = p.z * (1.0 + p.y * BEND);
  return vec3f(x, y * SLANT + h * RISE, h * SLANT - y * RISE);
}
/// Where a spot of the page is, if it lies at the height of the sea.
fn at_sea(q: vec2f) -> vec2f {
  let x = q.x; let y = q.y / SLANT; return vec2f(x - x * y * BEND, y - (y * y - x * x) * 0.5 * BEND);
}
`;
