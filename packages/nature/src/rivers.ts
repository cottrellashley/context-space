type Part = readonly [
  kind: number,
  wide: number,
  name: number,
  points: readonly number[],
  river: number,
  made?: number,
  was?: number,
];
/** The great rivers of today, in squares. See tools/nature/rivers.py. */
export interface GreatRivers {
  readonly step: number;
  readonly kinds: readonly string[];
  readonly names: readonly string[];
  /**
   * Each part of a river: which of the kinds it is, how many metres wide, which of the names, its points as steps, and which
   * river it is a part of. Of two that meet, one has an even number and one an odd one. See tools/nature/join.py. A part behind
   * a dam can also have the year in which there first was a lake, and how wide the river was before, each with 0 if nobody knows.
   */
  readonly squares: Readonly<Record<string, readonly Part[]>>;
}

/** Today's courses count for as long as today's kinds of country do. */
const SINCE = -9700;
/** Most of the wide water along a river lies behind a dam. Few of those were there before this year, if it does not say more. */
const DAMS = 1930;
/** Where nobody can tell how wide it was before, in metres. */
const NARROW = 300;

const middle = (all: number[]): number | undefined => all.sort((a, b) => a - b)[all.length >> 1];
/** How long a line of longitudes and latitudes is, in metres. */
function lengthOf(line: Float32Array): number {
  let long = 0;
  for (let i = 2; i < line.length; i += 2) {
    const flat = Math.cos((line[i + 1]! * Math.PI) / 180);
    long += Math.hypot((line[i]! - line[i - 2]!) * flat, line[i + 1]! - line[i - 1]!) * 111_195;
  }
  return long;
}

/** The rivers in the form that @hkp/grow takes. */
export function riversOf({ step, kinds, squares }: GreatRivers) {
  const all = Object.values(squares).flat();
  const lines = all.map(([, , , points]) => {
    const line = new Float32Array(points.length);
    const at = [0, 0];
    points.forEach((v, i) => {
      at[i % 2]! += v;
      line[i] = at[i % 2]! * step;
    });
    return line;
  });
  const behind = (kind: number): boolean => kinds[kind] === 'lake' || kinds[kind] === 'arm';
  const whole = new Map<number, { long: number; widths: number[] }>();
  all.forEach(([kind, wide, , , river], n) => {
    const own = whole.get(river) ?? { long: 0, widths: [] };
    whole.set(river, own);
    own.long += lengthOf(lines[n]!);
    // a lake behind a dam says nothing about how wide the river is
    if (!behind(kind)) own.widths.push(wide);
  });
  const usual = new Map([...whole].map(([n, { long, widths }]) => [n, { long, wide: middle(widths) }]));
  return {
    from: SINCE,
    lines: all.map(([kind, wide, , , river, made, was], n) => {
      const { long, wide: narrow = Math.min(wide, NARROW) } = usual.get(river)!;
      // before the dam there was a river all the way through the lake, and none in its arms
      const before = {
        until: made || DAMS,
        wide: kinds[kind] === 'arm' ? 0 : Math.min(wide, was || narrow),
      };
      return {
        ...{ line: lines[n]!, wide, side: (river % 2) as 0 | 1, of: { long, wide: narrow } },
        ...(behind(kind) && { before }),
      };
    }),
  };
}
