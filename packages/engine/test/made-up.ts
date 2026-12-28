import {
  type Cell,
  cellName,
  type MapSource,
  type Maps,
  type Moment,
  order,
  TILE_WIDE,
  UNMEASURED,
  upIn,
  type Vec3,
  between as yearsBetween,
} from '@hkp/contract';

let sets = 0;
/** The directions of all numbers of a tile. */
const spots = new Map<string, readonly Vec3[]>();
const spotsOf = (cell: Cell): readonly Vec3[] => {
  const name = cellName(cell);
  let all = spots.get(name);
  if (!all) {
    all = Array.from({ length: TILE_WIDE * TILE_WIDE }, (_, m) =>
      upIn(cell, ((m % TILE_WIDE) - 1) / 256, (Math.floor(m / TILE_WIDE) - 1) / 256),
    );
    spots.set(name, all);
  }
  return all;
};

/** What a map says at a spot: a number for each band, or not a number where nobody measured. */
export type Says = (up: Vec3) => readonly number[];
export interface MadeUpMap {
  readonly of: string;
  /** What it says at each of its dates. */
  readonly dates: readonly (readonly [when: Moment, says: Says])[];
  readonly step: number;
  readonly mean?: MapSource['mean'];
  /** Nobody measured anything finer than this level. */
  readonly finest: number;
}

/**
 * Measured maps of one globe that are worked out on the spot. What they say is known everywhere, so a picture that is drawn
 * from them can be held against the truth. `asked` keeps the names of all tiles that were fetched.
 */
export const madeUpMaps = (globe: string, all: readonly MadeUpMap[]): Maps & { readonly asked: string[] } => {
  const set = sets++;
  const asked: string[] = [];
  const sources = new Map<string, MapSource>();
  const sourceOf = ({ of, dates, step, mean, finest }: MadeUpMap, k: number): MapSource => {
    const id = `${of} ${k} of ${set}`;
    let source = sources.get(id);
    if (!source) {
      const says = dates[k]![1];
      source = {
        ...{ id, mean },
        find: async (cell) => {
          const n = 2 ** Math.max(0, cell.level - finest);
          const own: Cell = {
            ...{ face: cell.face, level: Math.min(cell.level, finest) },
            ...{ x: Math.floor(cell.x / n), y: Math.floor(cell.y / n) },
          };
          return {
            ...{ cell: own, range: [-20_000, 20_000] },
            load: async () => {
              asked.push(`${id} ${cellName(own)}`);
              const spots = spotsOf(own).map(says);
              const middle = spots[0]!.map((_, b) =>
                Math.round((spots.find((s) => s[b]! > -1e9)?.[b] ?? 0) / step),
              );
              const layers = middle.map((m, b) =>
                Int16Array.from(spots, (s) =>
                  Number.isNaN(s[b]!) ? UNMEASURED : Math.round(s[b]! / step) - m,
                ),
              );
              return { layers, middle, step };
            },
          };
        },
      };
      sources.set(id, source);
    }
    return source;
  };
  return {
    asked,
    at: (on, of, when) => {
      const map = on === globe ? all.find((m) => m.of === of) : undefined;
      if (!map) return undefined;
      const k = map.dates.findLastIndex(([w]) => order(w, when) <= 0);
      const to = map.dates[k + 1]?.[0];
      if (k < 0) {
        const left = yearsBetween(when, to!);
        return { maps: [undefined, sourceOf(map, 0)], share: 0, passed: 0, left, from: when, to: to! };
      }
      const from = map.dates[k]![0];
      const passed = yearsBetween(from, when);
      if (!to || passed === 0)
        return { maps: [sourceOf(map, k)], share: 0, passed, left: 0, from, to: to ?? from };
      const left = yearsBetween(when, to);
      return {
        ...{ maps: [sourceOf(map, k), sourceOf(map, k + 1)], share: passed / (passed + left) },
        ...{ passed, left, from, to },
      };
    },
  };
};
