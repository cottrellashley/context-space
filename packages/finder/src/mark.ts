/** Longitude and latitude, in degrees. */
export type LonLat = readonly [lon: number, lat: number];

/** What something is: an event, and of those a battle. A lens chooses by the first, and a drawing by both. */
export interface Sort {
  readonly type: string;
  readonly kind: string;
}

/**
 * One piece of a record: where it was for one stretch of time. A battle is one mark. A life is many, one for each stay and
 * one for each part of the way between. All that a finder has to know about a record is in its marks.
 */
export interface Mark {
  /** The record it is a piece of. */
  readonly of: string;
  readonly name: string;
  readonly sort: Sort;
  /** Years of the calendar, with their fractions. They may be without end. */
  readonly from: number;
  readonly to: number;
  readonly at: LonLat;
  /** Where it has got to at the end, if it was on its way. */
  readonly by?: LonLat;
  /** The widest view, in metres, and the longest stretch of time, in years, in which it is still worth showing. */
  readonly across: number;
  readonly over: number;
  /** How large it is, in metres across, at the beginning and at the end. */
  readonly size?: readonly [number, number];
  /** The same record goes on in another mark, before this one or after it. So it does not appear or go away there. */
  readonly after?: boolean;
  readonly before?: boolean;
  /** A few words more, such as the war that a battle was part of. */
  readonly more?: string;
}

/**
 * Marks as columns of numbers. Millions of objects would not fit in memory, and millions of numbers do. Importance is kept
 * as a power of 2, because what matters is how many times wider one view is than another.
 */
export interface Table {
  readonly count: number;
  readonly from: Float64Array;
  readonly to: Float64Array;
  /** Four to a mark: where it is at the beginning and at the end. */
  readonly at: Float64Array;
  readonly across: Float32Array;
  readonly over: Float32Array;
  /** Two to a mark, in metres. Nothing is known of its size where this is 0. */
  readonly size: Float32Array;
  readonly sort: Uint8Array;
  /** 1: it goes on from another mark. 2: another mark goes on from it. */
  readonly joins: Uint8Array;
  readonly sorts: readonly Sort[];
  id(i: number): string;
  name(i: number): string;
  more(i: number): string;
}

const none = (): string => '';

/** Room for a number of marks, with the words left out until somebody has them. */
export const blank = (
  count: number,
  sorts: readonly Sort[],
  words: Partial<Pick<Table, 'id' | 'name' | 'more'>> = {},
): Table => ({
  count,
  from: new Float64Array(count),
  to: new Float64Array(count),
  at: new Float64Array(count * 4),
  across: new Float32Array(count),
  over: new Float32Array(count),
  size: new Float32Array(count * 2),
  sort: new Uint8Array(count),
  joins: new Uint8Array(count),
  sorts,
  id: none,
  name: none,
  more: none,
  ...words,
});

export function tableOf(marks: readonly Mark[]): Table {
  const word = (s: Sort): string => `${s.type} ${s.kind}`;
  const sorts = [...new Map(marks.map((m) => [word(m.sort), m.sort])).values()];
  const places = new Map(sorts.map((s, i) => [word(s), i]));
  const t = blank(marks.length, sorts, {
    id: (i) => marks[i]!.of,
    name: (i) => marks[i]!.name,
    more: (i) => marks[i]!.more ?? '',
  });
  marks.forEach((m, i) => {
    t.from[i] = m.from;
    t.to[i] = m.to;
    t.at.set([...m.at, ...(m.by ?? m.at)], i * 4);
    t.across[i] = Math.log2(m.across);
    t.over[i] = Math.log2(m.over);
    if (m.size) t.size.set(m.size, i * 2);
    t.sort[i] = places.get(word(m.sort))!;
    t.joins[i] = (m.after ? 1 : 0) + (m.before ? 2 : 0);
  });
  return t;
}
