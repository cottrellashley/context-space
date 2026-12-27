import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Source } from '@hkp/data';

/** Kinds of numbers that a file can have in it. */
export const KINDS = ['i8', 'u8', 'i16', 'u16', 'i32', 'u32', 'f32', 'f64'] as const;

/** A net of numbers in a file, laid out along longitude and latitude. */
export interface Net {
  /** A file in the folder of the recipe, or one that has to be fetched first, which can be very large. */
  readonly file?: string;
  readonly fetch?: string;
  readonly sha256?: string;
  readonly numbers: (typeof KINDS)[number];
  /** Which byte comes first in the file. Nearly all files are `little`. */
  readonly order?: 'little' | 'big';
  /** So many bytes at the beginning of the file are something else. */
  readonly skip?: number;
  readonly width: number;
  readonly height: number;
  /** So many numbers for each place, one after the other. */
  readonly bands?: number;
  /** From the first column to the last, and from the first row to the last, in degrees, counted to the outer edges. */
  readonly lon: readonly [first: number, last: number];
  readonly lat: readonly [first: number, last: number];
  /** `true` if the first and the last number lie on the edges, and not half a step inside. */
  readonly edges?: boolean;
  /** What a number in the file has to be multiplied by, and what then has to be added. */
  readonly times?: number;
  readonly plus?: number;
  /** The number that stands where nothing was measured. */
  readonly none?: number;
}

/** What a folder in `content/fields` says of a measured map. */
export interface FieldRecipe {
  readonly format: 'field@1';
  readonly name: string;
  readonly about: string;
  readonly subjects: readonly string[];
  readonly source: Source;
  readonly mind?: string;
  /** The globe that it lies on. */
  readonly in: string;
  readonly when: string | { readonly from: string; readonly to: string };
  /** What was measured. `height` is in metres above the globe, and its grain follows from the scale. */
  readonly of: string;
  readonly unit?: string;
  /** The names of the bands, such as red, green and blue. */
  readonly bands?: readonly string[];
  readonly net: Net;
  /** How far off the source is by its own account, in its own unit. */
  readonly off: number;
  /** The smallest difference that is kept. It has to be told for everything but heights. */
  readonly step?: number;
  /** `light` if the numbers are the colours of a picture, so that a mean of them is the mean of their light. */
  readonly mean?: 'light';
  /** How fine it is to be made for now: a distance on the ground. Without it, as fine as the source is. */
  readonly grain?: string;
  /** The field that this one makes finer, in one part of the globe. */
  readonly over?: string;
  /** Over what distance the two go over into each other. */
  readonly blend?: string;
}

const LICENCES = /^(CC0-1\.0|CC-BY-(3|4)\.0|CC-BY-SA-(3|4)\.0|PDM-1\.0|public domain|ODC-BY-1\.0|ODbL-1\.0)$/;
const FIELDS = new Set(
  'format name about subjects source mind in when of unit bands net off step mean grain over blend'.split(
    ' ',
  ),
);
const NET = new Set(
  'file fetch sha256 numbers order skip width height bands lon lat edges times plus none'.split(' '),
);

/** Says in plain words what is wrong with a recipe. */
export function wrongIn(r: FieldRecipe): readonly string[] {
  const no: string[] = [];
  const must = (ok: unknown, text: string): void => void (ok || no.push(text));
  must(r.format === 'field@1', '"format" has to be "field@1"');
  for (const k of Object.keys(r)) must(FIELDS.has(k), `Nothing reads "${k}"`);
  for (const k of ['name', 'about', 'in', 'when', 'of'] as const) must(r[k], `It has no "${k}"`);
  must(r.subjects?.length, 'It has no "subjects"');
  const s = r.source;
  must(s?.title && s.url && s.licence, 'The "source" needs a "title", a "url" and a "licence"');
  must(!s?.licence || LICENCES.test(s.licence), `The licence "${s?.licence}" is not one that is known here`);
  must(/^\d{4}-\d{2}-\d{2}$/.test(s?.read ?? ''), 'The source needs "read", the day on which it was read');
  must(r.off >= 0, 'It needs "off": how far off the source is by its own account');
  must(r.step! > 0 || r.of === 'height', 'It needs "step": the smallest difference that is worth keeping');
  must(!r.over || r.blend, 'What makes another field finer needs "blend", such as "5 km"');
  const n = r.net;
  must(n, 'It has no "net"');
  if (!n) return no;
  for (const k of Object.keys(n)) must(NET.has(k), `Nothing reads "net.${k}"`);
  must(n.file || (n.fetch && n.sha256), 'The net needs a "file", or "fetch" with "sha256"');
  must(KINDS.includes(n.numbers), `"numbers" is one of ${KINDS.join(', ')}`);
  must(n.width > 1 && n.height > 1, 'The net needs its "width" and "height"');
  must(n.lon?.length === 2 && n.lat?.length === 2, 'The net needs "lon" and "lat", each from and to');
  must(
    n.lat?.every((v) => Math.abs(v) <= 90),
    'A latitude goes from -90 to 90',
  );
  must((n.bands ?? 1) === (r.bands?.length ?? 1), 'The net and the recipe do not have as many "bands"');
  must(r.mean !== 'light' || /^u/.test(n.numbers), 'Only whole numbers without a sign can be colours');
  return no;
}

export interface FieldFolder {
  readonly id: string;
  readonly path: string;
  readonly recipe: FieldRecipe;
}

const whenOf = ({ id, recipe }: FieldFolder): string => `${recipe.source.read} ${id}`;
/**
 * Every field in a folder, in the order in which their sources were read, with those that others lie over first. So a new
 * one comes last, and what was built of the others can stay.
 */
export function readFieldFolders(root: string): readonly FieldFolder[] {
  if (!existsSync(root)) return [];
  const all = readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(root, d.name, 'field.json')))
    .map((d): FieldFolder => {
      const path = join(root, d.name);
      const recipe = JSON.parse(readFileSync(join(path, 'field.json'), 'utf8')) as FieldRecipe;
      const wrong = wrongIn(recipe);
      if (wrong.length) throw new Error(`${d.name}/field.json: ${wrong.join('\n')}`);
      return { id: d.name, path, recipe };
    })
    .sort((a, b) => (whenOf(a) < whenOf(b) ? -1 : 1));
  const out: FieldFolder[] = [];
  const visit = (f: FieldFolder, from: readonly string[]): void => {
    if (out.includes(f)) return;
    if (from.includes(f.id))
      throw new Error(`These fields lie over each other: ${[...from, f.id].join(', ')}`);
    if (f.recipe.over) {
      const under = all.find((o) => o.id === f.recipe.over);
      if (!under) throw new Error(`${f.id} lies over "${f.recipe.over}", which is not there`);
      visit(under, [...from, f.id]);
    }
    out.push(f);
  };
  for (const f of all) visit(f, []);
  return out;
}
