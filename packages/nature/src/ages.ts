/** Where each square of today's map lay in older ages, and what it was. See tools/nature/ages.py. */
export interface Ages {
  /** How many degrees one square is wide, and one step to the north or south. */
  readonly cell: number;
  readonly band: number;
  readonly kinds: readonly ('land' | 'shallow' | 'deep')[];
  /** Before so many years ago no map says what was sea, and what is land today counts as land. */
  readonly seas: number;
  /** From the youngest to the oldest. Rows are runs from the north, each number is the step from the north pole times 3, plus the kind. */
  readonly ages: readonly { readonly ago: number; readonly rows: readonly (readonly number[])[] }[];
}

/** Which squares of today's map were land in one of the ages, by its number, row after row from the north. */
export function landIn(a: Ages, n: number): Uint8Array {
  const out: number[] = [];
  for (const row of a.ages[n]!.rows)
    for (let i = 0; i < row.length; i += 2)
      for (let k = 0; k < row[i + 1]!; k++) out.push(+(a.kinds[row[i]! % 3] === 'land'));
  return Uint8Array.from(out);
}

/** Where a spot of today lay so many years ago, as the nearest map has it. Later than halfway to the first one, there is none. */
export function landThen(a: Ages, lon: number, lat: number, ago: number) {
  if (ago < a.ages[0]!.ago / 2) return undefined;
  const near = a.ages.reduce((best, x) => (Math.abs(x.ago - ago) < Math.abs(best.ago - ago) ? x : best));
  const row = near.rows[Math.min(near.rows.length - 1, Math.max(0, Math.floor((90 - lat) / a.cell)))]!;
  let left = Math.floor(((((lon + 180) % 360) + 360) % 360) / a.cell);
  for (let i = 0; i < row.length; i += 2) {
    left -= row[i + 1]!;
    if (left >= 0) continue;
    const north = 90 - Math.floor(row[i]! / 3) * a.band;
    return { north: [north - a.band, north] as const, kind: a.kinds[row[i]! % 3]!, ago: near.ago };
  }
  return undefined;
}
