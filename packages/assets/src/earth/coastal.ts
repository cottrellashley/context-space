import type { Rings } from '@hkp/engine';
import type { Today } from './data.ts';

/** The globe in squares of a quarter of a degree. */
const EACH = 0.25;
const COLUMNS = 360 / EACH;
const ROWS = 180 / EACH;
const DEGREES = 180 / Math.PI;
/** A lake that reaches further than this from its middle is an inland sea. As an angle, and it is about 250 kilometres. */
const INLAND_SEA = 0.04;

/** Whether a place lies beside water, within about a third of a degree. */
export type Beside = (x: number, y: number, z: number) => boolean;

export interface Shores {
  /** Beside the sea, or an inland sea: a border follows the shore of those, and goes straight over a small lake. */
  readonly sea: Beside;
  /** Beside those or a lake of any size. */
  readonly water: Beside;
}

const made = new WeakMap<Today, Shores>();

/**
 * What lies beside one of today's coasts. The borders of states come from another source, and where they follow the water they do not
 * follow it quite as our coasts do.
 */
export function shoresOf(today: Today): Shores {
  let shores = made.get(today);
  if (!shores) {
    const sea = new Uint8Array(COLUMNS * ROWS);
    mark(sea, today.coast.all, 0);
    mark(sea, today.lake.all, INLAND_SEA);
    const water = Uint8Array.from(sea);
    mark(water, today.lake.all, 0);
    shores = {
      sea: (x, y, z) => sea[square(x, y, z)] === 1,
      water: (x, y, z) => water[square(x, y, z)] === 1,
    };
    made.set(today, shores);
  }
  return shores;
}

function square(x: number, y: number, z: number): number {
  const lon = Math.atan2(y, x) * DEGREES + 180;
  const lat = Math.asin(Math.max(-1, Math.min(1, z))) * DEGREES + 90;
  return Math.min(ROWS - 1, Math.floor(lat / EACH)) * COLUMNS + (Math.floor(lon / EACH) % COLUMNS);
}

/** Mark what lies beside those that reach further than `least` from their middle. */
function mark(squares: Uint8Array, { points, starts, caps, count }: Rings, least: number): void {
  for (let ring = 0; ring < count; ring++) {
    if (caps[ring * 4 + 3]! < least) continue;
    const first = starts[ring]!;
    const end = starts[ring + 1]!;
    for (let i = first; i < end; i++) {
      const p = i * 3;
      const q = (i + 1 < end ? i + 1 : first) * 3;
      const [dx, dy, dz] = [
        points[q]! - points[p]!,
        points[q + 1]! - points[p + 1]!,
        points[q + 2]! - points[p + 2]!,
      ];
      const steps = Math.max(1, Math.ceil((Math.hypot(dx, dy, dz) * DEGREES) / (EACH * 0.6)));
      for (let k = 0; k < steps; k++) {
        const u = k / steps;
        const at = square(points[p]! + dx * u, points[p + 1]! + dy * u, points[p + 2]! + dz * u);
        const row = Math.floor(at / COLUMNS);
        const column = at - row * COLUMNS;
        // the squares are narrower the nearer they lie to a pole
        const wide = Math.min(6, Math.ceil(1 / Math.max(0.1, Math.cos((row * EACH - 90) / DEGREES))));
        for (let r = Math.max(0, row - 1); r <= Math.min(ROWS - 1, row + 1); r++) {
          for (let c = column - wide; c <= column + wide; c++) {
            squares[r * COLUMNS + ((c + COLUMNS) % COLUMNS)] = 1;
          }
        }
      }
    }
  }
}
