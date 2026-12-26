import {
  type Ago,
  type Amount,
  DEGREE,
  Detail,
  file,
  Rings,
  readCurves,
  readOutlines,
  towards,
  type Vec,
} from '@hkp/engine';

/** A place where lava came up, and how far it ran. */
export interface Well {
  readonly middle: Vec;
  /** As an angle. */
  readonly reach: number;
  /** When it ran, as a share of all the lava there would be. */
  readonly from: number;
  readonly to: number;
}

/** The dark plains, with fewer corners to draw the smaller the Moon is. */
export interface Seas {
  readonly detail: Detail;
  readonly wells: readonly Well[];
}

export const seas = file(new URL('./more/seas.json', import.meta.url).href, (raw): Seas => {
  const { wells } = raw as { wells: readonly number[] };
  return {
    detail: new Detail(readOutlines(raw).sea ?? new Rings()),
    wells: Array.from({ length: wells.length / 5 }, (_, i) => {
      const [lon, lat, reach, from, to] = wells.slice(i * 5, i * 5 + 5) as [
        number,
        number,
        number,
        number,
        number,
      ];
      return { middle: towards(lon * DEGREE, lat * DEGREE), reach: reach * DEGREE, from, to };
    }),
  };
});

/** A crater that has bright rays: which one it is, when it was made, how far they go, and which ways. */
export interface Rayed {
  readonly which: number;
  /** Nothing if nobody has said. */
  readonly at: Ago | null;
  /** As an angle. */
  readonly rays: number;
  /** Turns from north by east, in radians. */
  readonly ways: readonly (readonly [from: number, to: number])[];
}

/** Each as the direction of its middle and the angle from there to its rim, from the widest to the smallest. */
export interface Craters {
  readonly list: Float32Array;
  /** Whether it lies on a dark plain. */
  readonly onSea: Uint8Array;
  readonly rayed: readonly Rayed[];
  /** Those that the lava went over. */
  readonly buried: Float32Array;
}

/** The mean radius of the Moon, in kilometres. */
const RADIUS = 1737.4;

export const craters = file(new URL('./more/craters.json', import.meta.url).href, (raw): Craters => {
  const file = raw as {
    named: readonly {
      which: number;
      at?: number | null;
      rays?: number;
      ways?: readonly (readonly [number, number])[];
    }[];
    seas: readonly number[];
    buried: readonly number[];
    craters: readonly number[];
  };
  const list = placed(file.craters, 0.1);
  const onSea = new Uint8Array(list.length / 4);
  for (const i of file.seas) onSea[i] = 1;
  return {
    list,
    onSea,
    buried: placed(file.buried, 0.1),
    rayed: file.named.flatMap(({ which, at = null, rays, ways }) =>
      rays && ways
        ? [{ which, at, rays: rays / RADIUS, ways: ways.map(([a, b]) => [a * DEGREE, b * DEGREE] as const) }]
        : [],
    ),
  };
});

function placed(threes: readonly number[], step: number): Float32Array {
  const list = new Float32Array((threes.length / 3) * 4);
  for (let i = 0; i * 3 < threes.length; i++) {
    const [x, y, z] = towards(threes[i * 3]! * step * DEGREE, threes[i * 3 + 1]! * step * DEGREE);
    list.set([x, y, z, threes[i * 3 + 2]! / 2 / RADIUS], i * 4);
  }
  return list;
}

/** One of the great basins. */
export interface Basin {
  readonly name: string;
  readonly at: Ago;
  readonly middle: Vec;
  /** From its middle to its rim, as an angle. */
  readonly reach: number;
}

export const basins = file(new URL('./data/basins.json', import.meta.url).href, (raw): readonly Basin[] =>
  (raw as { basins: { name: string; at: number; lon: number; lat: number; km: number }[] }).basins.map(
    ({ name, at, lon, lat, km }) => ({
      name,
      at,
      middle: towards(lon * DEGREE, lat * DEGREE),
      reach: km / 2 / RADIUS,
    }),
  ),
);

/** How far from the Earth it was, how much of it the plains cover, and more, at every moment. */
export const amounts = file(
  new URL('./data/curves.json', import.meta.url).href,
  (raw): Readonly<Record<string, Amount>> => readCurves(raw),
);
