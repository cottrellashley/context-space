/**
 * Draws the ground of a globe for a form that says `ground`, until the engine can. The maps come from where the engine will take
 * them: rows of dates that `npm run fields -- build` has made. All dates are loaded at once, on a coarse level, and the ground
 * is laid on a ball.
 */
import {
  cellName,
  type Form,
  type Moment,
  moment,
  order,
  SECONDS,
  secondsBetween,
  upIn,
} from '@hkp/contract';
import { type Fields, type Grid, HOLE, spotIn, unwritten, valueIn, WIDE } from '@hkp/data';
import ball from './ball.wgsl?raw';
import globe from './globe.wgsl?raw';

const LEVEL = 1;
const SIDE = 2 ** LEVEL;
const TILES = 6 * SIDE * SIDE;
const NET = TILES * WIDE * WIDE;

export interface Maps {
  readonly dates: readonly Moment[];
  readonly numbers: Uint32Array;
}

/** Reads all dates of a globe's ground. */
export const mapsOf = async (fields: Fields, on: string): Promise<Maps> => {
  const row = Object.entries(fields.file.fields)
    .filter(([, f]) => f.in === on)
    .map(([id, f]) => ({ id, of: f.of, from: unwritten(f.from, -1) }));
  const heights = row.filter((f) => f.of === 'height').sort((a, b) => order(a.from, b.from));
  const numbers = new Uint32Array(heights.length * NET);
  const lay = async (id: string | undefined, date: number, put: (v: number) => number) => {
    if (!id) return;
    const field = fields.get(id)!;
    const near = field.about.of === 'since';
    const all = Array.from({ length: TILES }, async (_, t) => {
      const cell = {
        ...{ face: Math.floor(t / (SIDE * SIDE)), level: LEVEL },
        ...{ x: t % SIDE, y: Math.floor(t / SIDE) % SIDE },
      };
      const line = (await field.line(cell))!;
      const { bands, step, cell: from }: Grid = await field.grid(line);
      const list = bands[0]!;
      const own = cellName(from) === cellName(cell);
      for (let j = 0; j < WIDE; j++) {
        for (let i = 0; i < WIDE; i++) {
          let v = own ? list[j * WIDE + i]! : HOLE;
          if (!own) {
            const [x, y] = spotIn(from, upIn(cell, (i - 1) / 256, (j - 1) / 256));
            v = near
              ? list[(Math.round(y) + 1) * WIDE + Math.round(x) + 1]!
              : Math.round(valueIn(list, step, x, y) / step);
          }
          if (v !== HOLE) numbers[(date * TILES + t) * WIDE * WIDE + j * WIDE + i]! |= put(v * step);
        }
      }
    });
    await Promise.all(all);
  };
  const clamped = (v: number, most: number) => Math.max(0, Math.min(most, Math.round(v)));
  await Promise.all(
    heights.flatMap(({ id, from }, date) => {
      const other = (of: string) => row.find((f) => f.of === of && order(f.from, from) === 0)?.id;
      return [
        lay(id, date, (v) => clamped((v + 16_384) / 2, 16_383)),
        lay(other('lava'), date, (v) => clamped(v * 15, 15) << 14),
        lay(other('since'), date, (v) => (clamped(v * 10, 16_383) << 18) >>> 0),
      ];
    }),
  );
  return { dates: heights.map((h) => h.from), numbers };
};

/** The same form, with its ground on a ball that the engine can draw. `steps` is how finely the ball is cut. */
export const onBall = (form: Form, { dates, numbers }: Maps, steps: number): Form => {
  const million = (a: Moment, b: Moment) => secondsBetween(a, b) / SECONDS / 1e6;
  return {
    ...form,
    gives: { ...form.gives, map_row: 'u32', map_gone: 'f32', map_left: 'f32' },
    state: (now, the) => {
      let k = 0;
      while (k < dates.length - 2 && order(dates[k + 1]!, now.when) <= 0) k++;
      const map = {
        ...{ map_row: k, map_gone: million(dates[k]!, now.when), map_left: million(now.when, dates[k + 1]!) },
      };
      return { ...form.state!(now, the), ...map };
    },
    lists: { ...form.lists, globe: { of: 'u32', count: numbers.length, make: () => numbers } },
    parts: form.parts.map((p) =>
      p.draw === 'ground'
        ? { draw: 'solid', shape: { ball: steps }, shader: `${globe}\n${p.shader}\n${ball}` }
        : p,
    ),
  };
};
