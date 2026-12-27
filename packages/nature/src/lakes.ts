import type { CoastSquare, LakePart } from './coasts.ts';

/** A lake that has a name in lakes.json. */
export interface Lake {
  readonly name: string;
  /** A spot well inside it on the fine coasts. */
  readonly at: readonly [lon: number, lat: number];
  /** How many square kilometres the outline has that it is in. All squares of the coasts have the same number for it. */
  readonly size: number;
  /** Where the name holds if one outline has several. */
  readonly box?: NonNullable<LakePart['box']>;
  readonly water: 'salt' | 'fresh';
  /** How much salt a litre has, the least and the most that was measured. */
  readonly grams?: readonly [number, number];
  /** The year in which people made it, and that in which it was gone. */
  readonly made?: number;
  readonly gone?: number;
  /** How many metres wide the river was that ran there before: at the least, mostly and at the most. */
  readonly river?: { readonly wide: readonly [number, number, number]; readonly source: string };
  readonly note?: string;
  readonly source: string;
}
/** From so many grams of salt in a litre on, the water of a lake is brine. */
const BRINE = 50;
/** What a drop of its water is, by the name of the step that says what is in it. */
export function dropOf(
  lake: Pick<Lake, 'water' | 'grams'> | undefined,
): 'water' | 'salt-lake-water' | 'brine' {
  if (lake?.water !== 'salt') return 'water';
  const [least, most] = lake.grams ?? [0, 0];
  return (least + most) / 2 < BRINE ? 'salt-lake-water' : 'brine';
}
type Own = CoastSquare['lakes'][number];

/** Everything that is known about the lake with such an outline. It is more than one lake if they have one outline. */
function those([size, shore]: Own, lakes: readonly Lake[]): readonly Lake[] {
  // another lake can be equally large, so it also has to be near for its size, in degrees
  const room = 1.5 + (3 * Math.sqrt(size)) / 111;
  return lakes.filter(({ size: its, at: [lon, lat] }) => {
    if (its !== size) return false;
    // near any part of its shore, as a reservoir is long
    for (let i = 0; i < shore.length; i += 2) {
      const [x, y] = [shore[i]!, shore[i + 1]!];
      const off = Math.abs(lon - x);
      if (Math.hypot(Math.min(off, 360 - off) * Math.cos((y * Math.PI) / 180), lat - y) < room) return true;
    }
    return false;
  });
}

/** A square of the coasts that also knows which of its lakes were not always there. */
export function dated(square: CoastSquare, lakes: readonly Lake[]): CoastSquare {
  if (!square.lakes.length) return square;
  return {
    ...square,
    lakes: square.lakes.map((own): Own => {
      const parts = those(own, lakes)
        .filter((l) => l.made !== undefined || l.gone !== undefined)
        .map(({ box, made, gone }) => ({
          ...(box && { box }),
          ...(made !== undefined && { from: made }),
          ...(gone !== undefined && { to: gone }),
        }));
      return parts.length ? [own[0], own[1], parts] : own;
    }),
  };
}

export interface Water {
  /** Its square kilometres. Where its outline has several names, that is not known for one of them. */
  readonly size?: number;
  /** What is known of it, if it has a name. */
  readonly lake?: Lake;
}
/** The lake that a spot is in, by what `coastAt` says of it, or nothing if it was not there in that year. */
export function waterIn(
  square: CoastSquare,
  is: number,
  lakes: readonly Lake[],
  [lon, lat]: readonly [number, number],
  year: number,
): Water | undefined {
  const own = square.lakes[(is >> 1) - 1];
  if (!own) return undefined;
  const some = those(own, lakes);
  const lake = some.find(
    ({ box }) => !box || (lon >= box[0] && lat >= box[1] && lon <= box[2] && lat <= box[3]),
  );
  if (lake && (year < (lake.made ?? year) || year >= (lake.gone ?? Number.POSITIVE_INFINITY)))
    return undefined;
  return { ...(!some.some((l) => l.box) && { size: own[0] }), ...(lake && { lake }) };
}
