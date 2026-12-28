import { between, type MapSource, type Maps, UNMEASURED } from '@hkp/contract';
import type { Field, Fields } from './field.ts';
import { type Grid, HOLE } from './grid.ts';
import { EVER, unwritten } from './times.ts';

/** The largest whole number on either side of the middle. */
const MOST = 32_767;

/** The numbers of a tile as they go to a graphics chip, in 16 bits each. */
const forChipOf = ({ bands, step: own }: Pick<Grid, 'bands' | 'step'>) => {
  const ends = bands.map((list) => {
    let [least, most] = [Infinity, -Infinity];
    for (const v of list) {
      if (v === HOLE) continue;
      if (v < least) least = v;
      if (v > most) most = v;
    }
    return least <= most ? ([least, most] as const) : ([0, 0] as const);
  });
  // only where the ground is higher than the tile is wide do 16 bits not reach. There a step is made larger
  let times = 1;
  while (ends.some(([least, most]) => (most - least) / times > 2 * MOST - 2)) times *= 2;
  const middle = ends.map(([least, most]) => Math.round((least + most) / 2 / times));
  const layers = bands.map((list, b) => {
    const out = new Int16Array(list.length);
    const m = middle[b]!;
    for (let i = 0; i < list.length; i++)
      out[i] = list[i] === HOLE ? UNMEASURED : Math.round(list[i]! / times) - m;
    return out;
  });
  return { layers, middle, step: own * times };
};

/** One field, as the engine asks for it. */
const sourceOf = (fields: Fields, field: Field): MapSource => ({
  // a field that was made anew has another root, and none of its old tiles count any more
  id: `${field.id} ${field.about.root.join(' ')}`,
  mean: field.about.mean,
  find: (cell, stop) =>
    fields.fresh(async () => {
      const line = await field.line(cell, stop);
      return (
        line && {
          ...{ cell: line.cell, range: [line.least, line.most] as const },
          load: async (s: AbortSignal) => forChipOf(await field.grid(line, s)),
        }
      );
    }),
});

/** All measured maps, as the engine asks for them. */
export const mapsFrom = (fields: Fields): Maps => {
  let known = new Map<string, MapSource>();
  let of = fields.file;
  const source = (field: Field): MapSource => {
    if (of !== fields.file) [known, of] = [new Map(), fields.file];
    let one = known.get(field.id);
    if (!one) {
      one = sourceOf(fields, field);
      known.set(field.id, one);
    }
    return one;
  };
  return {
    at(globe, what, when) {
      const stage = fields.at(globe, what, when);
      if (!stage) {
        // after the last field nothing is known, and before the first only what is to come
        const first = fields.next(globe, what, when);
        if (!first) return undefined;
        const to = unwritten(first.about.from, -1);
        return {
          maps: [undefined, source(first)],
          share: 0,
          passed: 0,
          left: between(when, to),
          from: EVER,
          to,
        };
      }
      const [one, next] = stage.fields;
      const { from, to, share } = stage;
      return {
        ...{ maps: next ? [source(one), source(next)] : [source(one)], share, from, to },
        passed: between(unwritten(one.about.from, -1), when),
        left: next ? between(when, to) : 0,
      };
    },
  };
};
