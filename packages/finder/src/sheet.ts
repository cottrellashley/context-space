import { type Box, nothing, take } from './box.ts';
import type { Cut } from './cut.ts';
import { bitOf, blank, most, type Sort, type Table } from './mark.ts';

/**
 * The files. An atlas is one contents page and any number of sheets, all of them JSON, and nothing has to run on the
 * server. The contents page says where every sheet is in place and time, so a reader can tell which ones it needs before
 * it has fetched any of them, and can ask for all of those at once.
 */
export const FORMAT = 'atlas@1';
/** Importance is written in eighths of a doubling. */
export const FINE = 8;
/** Changes are counted by how wide a view they matter in: 1 km and less, 2 km, 4 km and so on. */
export const RANKS = 16;
export const rankOf = (across: number): number => Math.min(RANKS - 1, Math.max(0, Math.floor(across) - 9));

export interface Contents {
  readonly format: typeof FORMAT;
  readonly name: string;
  readonly source: { readonly title: string; readonly url: string; readonly licence: string };
  /** Where one of its records can be read about, with {id} for the record. */
  readonly page?: string;
  readonly sorts: readonly Sort[];
  readonly count: number;
  /** For each sheet: the one above it, how many marks it has, the box they are in, and their sorts as bits. */
  readonly parent: readonly number[];
  readonly marks: readonly number[];
  readonly box: readonly number[];
  readonly holds: readonly number[];
  /** The widest view that anything on it matters in, written as on the sheets. */
  readonly most: readonly number[];
  /** How many changes it has of each rank. */
  readonly changes: readonly string[];
}

/** One sheet, as columns. What most marks do not have is left out where nobody has it. */
export interface Sheet {
  readonly id: readonly string[];
  readonly name: readonly string[];
  readonly from: readonly (number | null)[];
  readonly to: readonly (number | null)[];
  readonly at: readonly number[];
  readonly by?: readonly number[];
  readonly across: readonly number[];
  /** How much it matters at the end, if that is not the same as at the beginning. */
  readonly then?: readonly number[];
  readonly over: readonly number[];
  readonly close?: readonly number[];
  readonly sort: readonly number[];
  readonly joins?: readonly number[];
  readonly size?: readonly number[];
  readonly whole?: readonly number[];
  readonly words?: readonly string[];
  readonly more?: readonly number[];
}

const to = (v: number, places: number): number => Math.round(v * 10 ** places) / 10 ** places;
const year = (v: number): number | null => (Number.isFinite(v) ? to(v, Math.abs(v) < 2e4 ? 4 : 0) : null);
const each = <T>(ids: Int32Array, f: (i: number) => T): T[] => Array.from(ids, (i) => f(i));

export function sheetOf(t: Table, ids: Int32Array): Sheet {
  const at = each(ids, (i) => [to(t.at[i * 4]!, 4), to(t.at[i * 4 + 1]!, 4)]).flat();
  const by = each(ids, (i) => [to(t.at[i * 4 + 2]!, 4), to(t.at[i * 4 + 3]!, 4)]).flat();
  const across = each(ids, (i) => Math.round(t.across[i * 2]! * FINE));
  const then = each(ids, (i) => Math.round(t.across[i * 2 + 1]! * FINE));
  const more = each(ids, (i) => t.more(i));
  const words = [...new Set(more)];
  const close = each(ids, (i) => Math.round(t.close[i]! * FINE));
  const joins = each(ids, (i) => t.joins[i]!);
  const size = each(ids, (i) => [Math.round(t.size[i * 2]!), Math.round(t.size[i * 2 + 1]!)]).flat();
  // between two marks of the same record nothing asks how long it lasts
  const whole = each(ids, (i) =>
    (t.joins[i]! & 3) === 3 || t.whole[i] === Infinity ? 0 : to(t.whole[i]!, t.whole[i]! < 100 ? 2 : 0),
  );
  return {
    id: each(ids, (i) => t.id(i)),
    name: each(ids, (i) => t.name(i)),
    from: each(ids, (i) => year(t.from[i]!)),
    to: each(ids, (i) => year(t.to[i]!)),
    at,
    ...(by.some((v, k) => v !== at[k]) ? { by } : {}),
    across,
    ...(then.some((v, k) => v !== across[k]) ? { then } : {}),
    over: each(ids, (i) => Math.round(t.over[i]! * FINE)),
    ...(close.some(Boolean) ? { close } : {}),
    sort: each(ids, (i) => t.sort[i]!),
    ...(joins.some(Boolean) ? { joins } : {}),
    ...(size.some(Boolean) ? { size } : {}),
    ...(whole.some(Boolean) ? { whole } : {}),
    ...(more.some(Boolean) ? { words, more: more.map((w) => words.indexOf(w)) } : {}),
  };
}

export function readSheet(s: Sheet, sorts: readonly Sort[]): Table {
  const t = blank(s.id.length, sorts, {
    id: (i) => s.id[i]!,
    name: (i) => s.name[i]!,
    more: (i) => (s.more ? s.words![s.more[i]!]! : ''),
  });
  for (let i = 0; i < t.count; i++) {
    t.from[i] = s.from[i] ?? -Infinity;
    t.to[i] = s.to[i] ?? Infinity;
    for (let k = 0; k < 2; k++) {
      t.at[i * 4 + k] = s.at[i * 2 + k]!;
      t.at[i * 4 + 2 + k] = (s.by ?? s.at)[i * 2 + k]!;
      if (s.size) t.size[i * 2 + k] = s.size[i * 2 + k]!;
    }
    t.across[i * 2] = s.across[i]! / FINE;
    t.across[i * 2 + 1] = (s.then ?? s.across)[i]! / FINE;
    t.over[i] = s.over[i]! / FINE;
    if (s.close) t.close[i] = s.close[i]! / FINE;
    if (s.whole) t.whole[i] = s.whole[i]!;
    t.sort[i] = s.sort[i]!;
    if (s.joins) t.joins[i] = s.joins[i]!;
  }
  return t;
}

export function contentsOf(
  t: Table,
  sheets: readonly Cut[],
  about: Pick<Contents, 'name' | 'source' | 'page'>,
): Contents {
  const out = { box: [] as number[], holds: [] as number[], most: [] as number[], changes: [] as string[] };
  for (const { own } of sheets) {
    const b: Box = nothing();
    const changes = new Array<number>(RANKS).fill(0);
    let [holds, top] = [0, 0];
    for (const i of own) {
      take(b, t, i);
      if (!(t.joins[i]! & 4)) changes[rankOf(most(t, i))]!++;
      top = Math.max(top, Math.ceil(most(t, i) * FINE));
      holds |= bitOf(t.sort[i]!);
    }
    // rounded outwards, so that nothing falls out of its own box
    for (let k = 0; k < 6; k += 2) {
      out.box.push(Math.floor(b[k]! * 1e4) / 1e4 - 1e-4, Math.ceil(b[k + 1]! * 1e4) / 1e4 + 1e-4);
    }
    out.box.push(Math.max(-1e11, Math.floor(b[6]!)), Math.min(1e11, Math.ceil(b[7]!)));
    out.holds.push(holds);
    out.most.push(top);
    out.changes.push(changes.map((n) => n.toString(36)).join(' '));
  }
  return {
    format: FORMAT,
    ...about,
    sorts: t.sorts,
    count: t.count,
    parent: sheets.map((s) => s.parent),
    marks: sheets.map((s) => s.own.length),
    ...out,
    box: out.box.map((v) => to(v, 4)),
  };
}
