import type { Rings } from '@hkp/engine';
import type { Today } from './data.ts';

/** The globe in squares of a quarter of a degree. */
const EACH = 0.25;
const COLUMNS = 360 / EACH;
const ROWS = 180 / EACH;
const DEGREES = 180 / Math.PI;

const made = new WeakMap<Today, (x: number, y: number, z: number) => boolean>();

/**
 * Whether a place lies beside one of today's coasts or lakes, within about a third of a degree. The borders of states come from
 * another source, and where they follow the water they do not follow it quite as our coasts do.
 */
export function besideCoast(today: Today): (x: number, y: number, z: number) => boolean {
  let beside = made.get(today);
  if (!beside) {
    const squares = squaresOf(today);
    beside = (x, y, z) => squares[square(x, y, z)] === 1;
    made.set(today, beside);
  }
  return beside;
}

function square(x: number, y: number, z: number): number {
  const lon = Math.atan2(y, x) * DEGREES + 180;
  const lat = Math.asin(Math.max(-1, Math.min(1, z))) * DEGREES + 90;
  return Math.min(ROWS - 1, Math.floor(lat / EACH)) * COLUMNS + (Math.floor(lon / EACH) % COLUMNS);
}

function squaresOf(today: Today): Uint8Array {
  const squares = new Uint8Array(COLUMNS * ROWS);
  mark(squares, today.coast.all);
  mark(squares, today.lake.all);
  return squares;
}

function mark(squares: Uint8Array, { points, starts, count }: Rings): void {
  for (let ring = 0; ring < count; ring++) {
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
