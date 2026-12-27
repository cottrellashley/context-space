import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Role } from '@hkp/contract';
import { GAPS, type Gap, ROLES, type Source } from '@hkp/data';
import type { RowsAt } from './rows.ts';
import type { Words } from './sums.ts';

/**
 * A place, as a recipe tells it: the name of a record that is a place, such as `us-counties/36061`, or a point on a
 * globe, or a point in space. Every part of it can have columns in it.
 */
export type Where =
  | string
  | {
      readonly in?: string;
      readonly lon: string;
      readonly lat: string;
      readonly up?: string;
      readonly radius?: string;
    }
  | {
      readonly in: string;
      readonly x: string;
      readonly y: string;
      readonly z: string;
      readonly unit?: string;
      readonly radius?: string;
    }
  | { readonly in: string; readonly all: true }
  /** The outline that the row brings with it, from a file with shapes. */
  | { readonly in?: string; readonly outline: true }
  /** The way that the row brings with it. Its points are spread evenly from the first date to the last. */
  | { readonly in?: string; readonly path: true };

/** What one row says of one thing. Rows with the same `id` are one thing at different dates. */
export interface Thing {
  readonly id: string;
  readonly kind: string;
  readonly name: string;
  readonly say?: string;
  readonly tags?: readonly string[];
  readonly page?: string;
  readonly sure?: string;
  /** Its place, or its places by what they are to it: at, from, to, about, made. */
  readonly where: Where | { readonly [role in Role]?: Where };
  /**
   * A date, or a beginning and an end. Dates can be rough: `between 1810 and 1842`, `about 1660`, `1840s`. `within` says
   * how far off `about` can be, such as `10 years`, and how far `before`, `by` and `after` can reach where the thing itself
   * does not begin or end there.
   */
  readonly when: string | { readonly from: string; readonly to?: string; readonly within?: string };
  /** When people came to know of it, if that is told. That is not when it was so. */
  readonly known?: string;
  /**
   * What is so between two rows of the same thing. `still`: each row holds for its own date only. `holds`: a row holds
   * until the next one. `moves`: it goes straight on from one to the next.
   */
  readonly between?: 'still' | 'holds' | 'moves';
  /** How long the last row holds, or how long it takes when all that is known is a moment. */
  readonly lasts?: string;
  readonly counts?: {
    readonly of: string;
    readonly is: string;
    /** What stands in the table where there is no number, and whether nobody knows it or somebody does not say it. */
    readonly missing?: Readonly<Record<string, Gap>>;
  };
  /** More numbers for each row, for whoever draws it. */
  readonly numbers?: Readonly<Record<string, string>>;
  /** What makes one more important than another. The most important are seen from the furthest off. */
  readonly weight?: string;
  readonly widest?: string;
  readonly closest?: string;
  readonly over?: string;
  readonly links?: readonly { readonly as: string; readonly to: string }[];
}

/** Something that is known about the whole from elsewhere, so that a wrong column does not go unseen. */
export interface Proof {
  readonly say: string;
  readonly sum: string;
  readonly only?: string;
  readonly is: number;
  /** How far off it may be, as a part of it: 0.01 is one in a hundred. */
  readonly within?: number;
  readonly url?: string;
}

export interface Recipe {
  readonly format: 'set@1';
  readonly name: string;
  readonly about: string;
  readonly subjects: readonly string[];
  readonly source: Source;
  /** What somebody has to know before they rely on it. */
  readonly mind?: string;
  readonly rows: RowsAt;
  /** Turns columns into rows: `Dest_*` gives a row for each such column, with its name and its value. */
  readonly melt?: { readonly columns: string; readonly name: string; readonly value: string };
  readonly words?: Words;
  readonly let?: Readonly<Record<string, string>>;
  readonly only?: string;
  readonly thing: Thing;
  /** Rows that cannot be placed, and why that is all right. */
  readonly leaves?: Readonly<Record<string, string>>;
  readonly proofs?: readonly Proof[];
  /** Names that records had before, and what they are called now. */
  readonly moved?: Readonly<Record<string, string>>;
}

/** The licences under which data may be brought in. Others have to be talked about first. */
const LICENCES =
  /^(CC0-1\.0|CC-BY-(3|4)\.0|CC-BY-SA-(3|4)\.0|PDM-1\.0|public domain|ODC-BY-1\.0|ODbL-1\.0|MIT|ISC)$/;
const FIELDS = new Set(
  'format name about subjects source mind rows melt words let only thing leaves proofs moved'.split(' '),
);
const THING = new Set(
  'id kind name say tags page sure where when known between lasts counts numbers weight widest closest over links'.split(
    ' ',
  ),
);

/** Says in plain words what is wrong with a recipe. */
export function wrongIn(r: Recipe): readonly string[] {
  const no: string[] = [];
  const must = (ok: unknown, text: string): void => void (ok || no.push(text));
  must(r.format === 'set@1', '"format" has to be "set@1"');
  for (const k of Object.keys(r)) must(FIELDS.has(k), `Nothing reads "${k}"`);
  must(r.name?.trim(), 'It has no "name"');
  must(r.about?.trim(), 'It has no "about": one or two sentences on what the numbers are');
  must((r.about?.length ?? 0) <= 300, '"about" is longer than 300 letters');
  must(r.subjects?.length, 'It has no "subjects"');
  const s = r.source;
  must(s?.title && s.url && s.licence, 'The "source" needs a "title", a "url" and a "licence"');
  must(!s?.url || /^https:\/\//.test(s.url), 'The "url" of the source has to begin with https://');
  must(!s?.licence || LICENCES.test(s.licence), `The licence "${s?.licence}" is not one that is known here`);
  must(/^\d{4}-\d{2}-\d{2}$/.test(s?.read ?? ''), 'The source needs "read", the day on which it was read');
  must(
    r.rows && ('file' in r.rows || ('fetch' in r.rows && r.rows.sha256)),
    '"rows" needs a "file", or "fetch" with "sha256"',
  );
  const t = r.thing;
  must(t, 'It has no "thing"');
  if (!t) return no;
  for (const k of Object.keys(t)) must(THING.has(k), `Nothing reads "thing.${k}"`);
  for (const k of ['id', 'kind', 'name', 'where', 'when'] as const) must(t[k], `The thing has no "${k}"`);
  must(!t.kind || /^[a-z][a-z-]*$/.test(t.kind), 'A kind is one word in small letters');
  for (const why of Object.values(t.counts?.missing ?? {}))
    must(GAPS.includes(why), `A number that is missing is ${GAPS.join(' or ')}, and not "${why}"`);
  must(!t.between || /^(still|holds|moves)$/.test(t.between), '"between" is still, holds or moves');
  return no;
}

export const rolesOf = (w: Thing['where']): readonly (readonly [Role, Where])[] => {
  if (typeof w === 'string' || 'lon' in w || 'x' in w || 'all' in w || 'outline' in w || 'path' in w)
    return [['at', w as Where]];
  const roles = w as { readonly [role in Role]?: Where };
  return ROLES.flatMap((role) => (roles[role] ? [[role, roles[role]] as const] : []));
};

export interface Folder {
  readonly id: string;
  readonly path: string;
  readonly recipe: Recipe;
}

/** Every set in a folder of sets, with those that others take their places from first. */
export function readFolders(root: string): readonly Folder[] {
  const all = readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(root, d.name, 'set.json')))
    .map((d): Folder => {
      const path = join(root, d.name);
      try {
        return { id: d.name, path, recipe: JSON.parse(readFileSync(join(path, 'set.json'), 'utf8')) };
      } catch (e) {
        throw new Error(`${d.name}/set.json cannot be read: ${(e as Error).message}`);
      }
    })
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const names = new Set(all.map((f) => f.id));
  const out: Folder[] = [];
  const visit = (f: Folder, from: readonly string[]): void => {
    if (out.includes(f)) return;
    if (from.includes(f.id))
      throw new Error(`These sets take places from each other: ${[...from, f.id].join(', ')}`);
    for (const id of placesOf(f.recipe)) {
      if (names.has(id) && id !== f.id) visit(all.find((o) => o.id === id)!, [...from, f.id]);
    }
    out.push(f);
  };
  for (const f of all) visit(f, []);
  return out;
}

/** The sets that a recipe takes places or names from. It may name some that are none. */
export function placesOf({ thing, words, let: sums }: Recipe): readonly string[] {
  const text = JSON.stringify([thing, words, sums]);
  const found = [...text.matchAll(/"([a-z][a-z0-9-]*)\/|\|([a-z][a-z0-9-]*)\??[|}]/g)];
  return [...new Set(found.map((m) => m[1] ?? m[2]!))];
}
