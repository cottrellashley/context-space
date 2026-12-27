import { type CoastMap, type CoastSquare, coastAt, type Lake, type Water, waterIn } from '@hkp/nature';

/** What there is at a spot in our time. Water that is not a lake is the sea. */
export type Shore = { readonly is: 'land' | 'sea' } | ({ readonly is: 'lake' } & Water);
const [LAND, SEA] = [{ is: 'land' }, { is: 'sea' }] as const;

/** Where there is land, sea or a lake today, as closely as it is known. The page only reads the squares that somebody is over. */
export class Waters {
  readonly #map: CoastMap;
  readonly #lakes: readonly Lake[];
  readonly #read: (row: number, column: number) => Promise<CoastSquare>;
  /** Those that have been asked for, each with its lines once they are there. */
  readonly #squares = new Map<string, CoastSquare | undefined>();
  #last: { readonly key: string; readonly shore: Shore } | undefined;

  constructor(
    map: CoastMap,
    lakes: readonly Lake[],
    read: (row: number, column: number) => Promise<CoastSquare>,
  ) {
    [this.#map, this.#lakes, this.#read] = [map, lakes, read];
  }
  /** Nothing comes back as long as it is not known. The lines are only sent for if `wants` says so. */
  at(lon: number, lat: number, year: number, wants = false): Shore | undefined {
    const { cell, rows } = this.#map;
    const row = Math.min(rows.length - 1, Math.max(0, Math.floor((90 - lat) / cell)));
    const across = (((lon + 180) % 360) + 360) % 360;
    const column = Math.floor(across / cell);
    const all = rows[row]![column];
    if (all !== 'x') return all === '#' ? LAND : SEA;
    const name = `${row}-${column}`;
    const square = this.#squares.get(name);
    if (!square) {
      if (wants && !this.#squares.has(name)) this.#send(name, row, column);
      return undefined;
    }
    // somebody who stands still asks in every picture
    const key = `${name} ${lon.toFixed(4)} ${lat.toFixed(4)} ${year.toFixed(1)}`;
    if (this.#last?.key !== key) this.#last = { key, shore: this.#shore(square, across - 180, lat, year) };
    return this.#last.shore;
  }
  #shore(square: CoastSquare, lon: number, lat: number, year: number): Shore {
    const is = coastAt(this.#map, square, lon, lat);
    if (is < 2) return is ? LAND : SEA;
    const water = waterIn(square, is, this.#lakes, [lon, lat], year);
    return water ? { is: 'lake', ...water } : LAND;
  }
  #send(name: string, row: number, column: number): void {
    this.#squares.set(name, undefined);
    this.#read(row, column).then(
      (square) => {
        this.#squares.set(name, square);
      },
      () => {
        // whoever asks again later sends for it again
        this.#squares.delete(name);
      },
    );
  }
}

/** The name of a lake, and a sentence or two about it. */
export function toldOf({ size, lake }: Water): { readonly name: string; readonly say: string } {
  const wide =
    size === undefined ? '' : `${Number(size.toPrecision(3)).toLocaleString('en')} square kilometres`;
  if (!lake) return { name: 'A lake', say: `It covers ${wide}.` };
  const { name, water, grams, made, note } = lake;
  const [least, most] = grams ?? [0, 0];
  const say = [
    `${water === 'salt' ? 'Salt' : 'Fresh'} water${wide && `, ${wide} of it`}.`,
    ...(grams && !note?.includes('grams')
      ? [
          `A litre holds ${least === most ? most : `${least} to ${most}`} grams of salt, and one of the ocean 35.`,
        ]
      : []),
    ...(made !== undefined && !note ? [`People made it in ${made}.`] : []),
    ...(note ? [note] : []),
  ];
  return { name, say: say.join(' ') };
}
