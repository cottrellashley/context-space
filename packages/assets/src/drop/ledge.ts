/** The edge of rock that the drop hangs from. */
import { ease, mix, type Pen, seeded } from '@hkp/engine';
import { FILM } from './engrave.ts';
import { TOP } from './shape.ts';

/** How far it goes to each side, and up. Beyond this the lines have run out. */
export const ROCK = { wide: 0.62, high: 0.13 };

/** The beds the rock lies in, from the lower edge up: how high each is, and how heavy its line. */
const BEDS = [
  [0, 1.25],
  [0.009, 1.05],
  [0.019, 0.9],
  [0.031, 0.8],
  [0.046, 0.7],
  [0.064, 0.62],
  [0.087, 0.56],
  [0.115, 0.5],
] as const;

const rough = (x: number): number =>
  0.5 * Math.sin(x * 9 + 1) + 0.3 * Math.sin(x * 21 + 2) + 0.2 * Math.sin(x * 43);
/** The line of a bed. It is level where the water is, and the higher it lies the less it follows the edge. */
const bedAt = (x: number, high: number): number =>
  TOP - high - (0.018 - 0.06 * high) * (0.7 + rough(x + high)) * ease(Math.abs(x), FILM - high, FILM + 0.14);

interface Cut {
  readonly points: readonly number[];
  readonly weight: number;
}
const PARTS = 40;

/** Every bed is cut in several strokes, each thin at both ends, and there is less of it the higher it lies. */
const cuts: readonly Cut[] = (() => {
  const chance = seeded(12);
  return BEDS.flatMap(([high, weight], row) => {
    const reach = ROCK.wide * Math.sqrt(1 - (high / (ROCK.high * 1.06)) ** 2);
    if (row === 0) return [stroke(-reach, reach, high, weight)];
    const list: Cut[] = [];
    let x = -reach + 0.05 * chance();
    while (x < reach - 0.05) {
      const end = Math.min(reach, x + mix(0.16, 0.5, chance()));
      list.push(stroke(x, end, high, weight * mix(0.8, 1.2, chance())));
      x = end + mix(0.004, 0.012 + 0.5 * high, chance());
    }
    return list;
  });
})();

function stroke(from: number, to: number, high: number, weight: number): Cut {
  const points = Array.from({ length: PARTS + 1 }, (_, i) => mix(from, to, i / PARTS));
  return { points: points.flatMap((x) => [x, bedAt(x, high)]), weight };
}

/** `much` is how much of it there is. It grows to both sides from where the drop hangs. */
export function ledge(pen: Pen, much: number): void {
  const reach = ROCK.wide * 1.1 * much;
  for (const { points, weight } of cuts) {
    const thin = (i: number): number => {
      const end = Math.min(i, PARTS - i) / PARTS;
      return weight * ease(end, -0.05, 0.3) * ease(reach - Math.abs(points[2 * i]!), 0, 0.08);
    };
    pen.swell(points, (i) => (thin(i) < 0.06 ? 0 : thin(i)));
  }
}
