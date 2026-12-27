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

/** How wide a river is half way along, if its parts lay in the order of their widths. */
function middle(parts: [wide: number, long: number][]): number | undefined {
  let left = parts.reduce((sum, [, long]) => sum + long, 0) / 2;
  return parts
    .sort((a, b) => a[0] - b[0])
    .find(([, long]) => {
      left -= long;
      return left <= 0;
    })?.[0];
}
/** How long a line of longitudes and latitudes is, in metres. */
function lengthOf(line: Float32Array): number {
  let long = 0;
  for (let i = 2; i < line.length; i += 2) {
    const flat = Math.cos((line[i + 1]! * Math.PI) / 180);
    long += Math.hypot((line[i]! - line[i - 2]!) * flat, line[i + 1]! - line[i - 1]!) * 111_195;
  }
  return long;
}
/** For both ends of each part, by which other part its river goes on from there, or nothing where it does not. */
function nextOf(parts: readonly Part[]): (number | undefined)[][] {
  // each end is the number of its part times two, and one more for the last point
  const rivers = new Map<number, Map<number, number[]>>();
  parts.forEach(([, , , points, river], n) => {
    const meet = rivers.get(river) ?? new Map<number, number[]>();
    rivers.set(river, meet);
    let [x, y] = [points[0]!, points[1]!];
    for (const end of [0, 1]) {
      if (end)
        for (let i = 2; i < points.length; i += 2) {
          x += points[i]!;
          y += points[i + 1]!;
        }
      const some = meet.get(x * 1e6 + y);
      if (some) some.push(n * 2 + end);
      else meet.set(x * 1e6 + y, [n * 2 + end]);
    }
  });
  const next: (number | undefined)[][] = parts.map(() => [undefined, undefined]);
  for (const meet of rivers.values())
    for (const [a, b, more] of meet.values()) {
      if (b === undefined || more !== undefined || a! >> 1 === b >> 1) continue;
      next[a! >> 1]![a! & 1] = b >> 1;
      next[b >> 1]![b & 1] = a! >> 1;
    }
  return next;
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
  const longs = lines.map(lengthOf);
  const held = all.map(([kind]) => kinds[kind] === 'lake' || kinds[kind] === 'arm');
  const whole = new Map<number, { long: number; widths: [number, number][] }>();
  all.forEach(([, wide, , , river], n) => {
    const own = whole.get(river) ?? { long: 0, widths: [] };
    whole.set(river, own);
    own.long += longs[n]!;
    // a lake behind a dam says nothing about how wide the river is
    if (!held[n]) own.widths.push([wide, longs[n]!]);
  });
  const usual = new Map([...whole].map(([n, { long, widths }]) => [n, { long, wide: middle(widths) }]));
  const usualOf = ([, wide, , , river]: Part): number => usual.get(river)!.wide ?? Math.min(wide, NARROW);
  const now = all.map(([, wide]) => wide);
  // before the dam there was a river all the way through the lake, and none in its arms
  const then = all.map((part, n) => {
    const [kind, wide, , , , , was] = part;
    if (!held[n]) return wide;
    return kinds[kind] === 'arm' ? 0 : Math.min(wide, was || usualOf(part));
  });
  const next = nextOf(all);
  /**
   * How wide a part is at its ends, if that is not as wide as in its middle. From the middle of one part to the middle of the
   * next the water widens evenly, but a lake begins and ends as wide as the river that runs through it.
   */
  const endsOf = (wides: readonly number[], n: number) => {
    const own = wides[n]!;
    const [a, b] = next[n]!.map((m) => {
      if (m === undefined || !wides[m] || !own) return own;
      if (held[n] !== held[m]) return held[n] ? wides[m] : own;
      return own + ((wides[m] - own) * longs[n]!) / (longs[n]! + longs[m]!);
    }) as [number, number];
    return a === own && b === own ? {} : { ends: [a, b] as const };
  };
  return {
    from: SINCE,
    lines: all.map((part, n) => {
      const [, wide, , , river, made] = part;
      return {
        ...{ line: lines[n]!, wide, ...endsOf(now, n), side: (river % 2) as 0 | 1 },
        of: { long: usual.get(river)!.long, wide: usualOf(part) },
        ...(held[n] && { before: { until: made || DAMS, wide: then[n]!, ...endsOf(then, n) } }),
      };
    }),
  };
}
