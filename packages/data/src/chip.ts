import type { FieldTile } from './field.ts';

/** Stands for a number that nobody measured. */
export const NONE = -32_768;
/** The largest whole number on either side of the middle. */
const MOST = 32_767;

/**
 * A tile of a measured map as it goes to a graphics chip, in a texture of the format `r16sint` with one layer for each
 * band. A number is `(middle + whole) * step`, and a chip works that out without losing a digit.
 *
 * Half floats would take as much room and a chip can filter them. But they are exact only up to 2,048 steps from the middle,
 * and among mountains that is not enough: slopes get terraces, and tiles that lie beside each other do not quite meet.
 * So filter these by hand. One `textureGather` gives the four numbers round a spot, and the slope as well.
 */
export interface ForChip {
  /** `WIDE` whole numbers along each side, for each band. `NONE` where nothing was measured. */
  readonly layers: readonly Int16Array[];
  /** One for each band. They are whole numbers too. */
  readonly middle: readonly number[];
  readonly step: number;
}

export function forChip({ bands, step: own }: Pick<FieldTile, 'bands' | 'step'>): ForChip {
  const ends = bands.map((list) => {
    let [least, most] = [Infinity, -Infinity];
    for (const v of list) {
      if (v < least) least = v;
      if (v > most) most = v;
    }
    return least <= most ? ([least, most] as const) : ([0, 0] as const);
  });
  // only where the ground is higher than the tile is wide do 16 bits not reach. There a step is made larger
  let step = own;
  while (ends.some(([least, most]) => (most - least) / step > 2 * MOST - 2)) step *= 2;
  const middle = ends.map(([least, most]) => Math.round((least + most) / 2 / step));
  const layers = bands.map((list, b) =>
    Int16Array.from(list, (v) => (Number.isNaN(v) ? NONE : Math.round(v / step) - middle[b]!)),
  );
  return { layers, middle, step };
}
