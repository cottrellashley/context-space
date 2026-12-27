/** The great rivers of today, in squares. See tools/nature/rivers.py. */
export interface GreatRivers {
  readonly step: number;
  readonly kinds: readonly string[];
  readonly names: readonly string[];
  /** Each part of a river: which of the kinds it is, how many metres wide, which of the names, and its points as steps. */
  readonly squares: Readonly<
    Record<string, readonly (readonly [number, number, number, readonly number[]])[]>
  >;
}

/** Today's courses count for as long as today's kinds of country do. */
const SINCE = -9700;
/** Most of the wide water along a river lies behind a dam. Few of those were there before this year. */
const DAMS = 1930;
/** Where nobody can tell how wide it was before, in metres. */
const NARROW = 300;

const middle = (all: number[]): number => all.sort((a, b) => a - b)[all.length >> 1]!;

/** The rivers in the form that @hkp/grow takes. */
export function riversOf({ step, kinds, squares }: GreatRivers) {
  const all = Object.values(squares).flat();
  const widths = new Map<number, number[]>();
  for (const [kind, wide, name] of all)
    if (name && kinds[kind] === 'river') widths.set(name, [...(widths.get(name) ?? []), wide]);
  const usual = new Map([...widths].map(([name, own]) => [name, middle(own)]));
  return {
    from: SINCE,
    lines: all.map(([kind, wide, name, points]) => {
      const line = new Float32Array(points.length);
      const at = [0, 0];
      points.forEach((v, i) => {
        at[i % 2]! += v;
        line[i] = at[i % 2]! * step;
      });
      const was = Math.min(wide, usual.get(name) ?? NARROW);
      return { line, wide, ...(kinds[kind] === 'lake' && { before: { until: DAMS, wide: was } }) };
    }),
  };
}
