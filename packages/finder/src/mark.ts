/** Longitude and latitude, in degrees. */
export type LonLat = readonly [lon: number, lat: number];

/** What something is: an event, and of those a battle. A drawing goes by these two, and a lens by them and by the tags. */
export interface Sort {
  readonly type: string;
  readonly kind: string;
  /** Everything else that can be said of it in a word, such as `war` or `chemistry`. */
  readonly tags?: readonly string[];
  /** What its size is counted in. */
  readonly in?: 'people' | 'metres';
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
  /**
   * The widest view, in metres, in which it is still worth showing. A city that grows matters more at the end of a mark
   * than at the beginning, so it can be two numbers.
   */
  readonly across: number | readonly [number, number];
  /** The longest stretch of time, in years, in which it is still worth showing. */
  readonly over: number;
  /** The narrowest view, in metres, in which it still means something. Left out, there is none. */
  readonly close?: number;
  /** How large it is at the beginning and at the end, in what its sort is counted in. */
  readonly size?: readonly [number, number];
  /** The same record goes on in another mark, before this one or after it. So it does not appear or go away there. */
  readonly after?: boolean;
  readonly before?: boolean;
  /** How long the whole record lasts, in years, where this mark is only a piece of it. */
  readonly whole?: number;
  /** Its dates are only the first and the last that are known, so nothing happened then. */
  readonly quiet?: boolean;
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
  /** Two to a mark, at the beginning and at the end. */
  readonly across: Float32Array;
  readonly over: Float32Array;
  /** 0 where there is none. */
  readonly close: Float32Array;
  /** Two to a mark. Nothing is known of its size where this is 0. */
  readonly size: Float32Array;
  /** 0 where the mark is the whole record. */
  readonly whole: Float32Array;
  readonly sort: Uint16Array;
  /**
   * 1: it goes on from another mark. 2: another mark goes on from it. 4: nothing happens at its first or last date. 8: it
   * is not to be shown, because the same thing is here in a better form. 16: that is so as well, but it says how large the
   * thing was.
   */
  readonly joins: Uint8Array;
  readonly sorts: readonly Sort[];
  id(i: number): string;
  name(i: number): string;
  more(i: number): string;
}

/** A sheet remembers which sorts are on it as 32 bits. Where there are more sorts than that, the last bit is for the rest. */
export const bitOf = (sort: number): number => 1 << Math.min(31, sort);

/** The widest view, as a power of 2, that a mark is ever worth showing in. */
export const most = (t: Table, i: number): number => Math.max(t.across[i * 2]!, t.across[i * 2 + 1]!);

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
  across: new Float32Array(count * 2),
  over: new Float32Array(count),
  close: new Float32Array(count),
  size: new Float32Array(count * 2),
  whole: new Float32Array(count),
  sort: new Uint16Array(count),
  joins: new Uint8Array(count),
  sorts,
  id: none,
  name: none,
  more: none,
  ...words,
});

/** Some of the marks of a table, as a table of their own. */
export function part(t: Table, ids: ArrayLike<number>): Table {
  const out = blank(ids.length, t.sorts, {
    id: (i) => t.id(ids[i]!),
    name: (i) => t.name(ids[i]!),
    more: (i) => t.more(ids[i]!),
  });
  for (const [key, column] of Object.entries(out)) {
    if (!ArrayBuffer.isView(column)) continue;
    const [to, old] = [column as Float64Array, t[key as 'at']];
    const wide = t.count ? old.length / t.count : 1;
    for (let i = 0; i < ids.length; i++) {
      for (let k = 0; k < wide; k++) to[i * wide + k] = old[ids[i]! * wide + k]!;
    }
  }
  return out;
}

export function tableOf(marks: readonly Mark[]): Table {
  const word = (s: Sort): string => [s.type, s.kind, ...(s.tags ?? [])].join();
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
    const [a, b] = typeof m.across === 'number' ? [m.across, m.across] : m.across;
    t.across.set([Math.log2(a), Math.log2(b)], i * 2);
    t.over[i] = Math.log2(m.over);
    if (m.close) t.close[i] = Math.log2(m.close);
    if (m.size) t.size.set(m.size, i * 2);
    if (m.whole) t.whole[i] = m.whole;
    t.sort[i] = places.get(word(m.sort))!;
    t.joins[i] = (m.after ? 1 : 0) + (m.before ? 2 : 0) + (m.quiet ? 4 : 0);
  });
  return t;
}
