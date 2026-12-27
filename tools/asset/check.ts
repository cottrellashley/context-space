import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { type Form, metres, moment, type Record as Thing, yearOf } from '@hkp/contract';
import { type Line, lifeFrom, lineFor, lives } from '../../content/forms/built/life.ts';
import { build, model } from '../../content/forms/built/model.ts';
import { type Built, type Grade, ROW } from '../../content/forms/built/yard.ts';
import { holes, SIDES } from './whole.ts';

/** Something that is missing or wrong, and the rule in docs/standard.md that it goes against. */
export interface Wrong {
  rule: number;
  says: string;
}

/** What is asked of a thing the size of a house. A larger one may have more, in step with how far it reaches. */
export const MOST = { triangles: [1_000_000, 400_000, 150_000], bytes: 8_000_000 } as const;

/** What a person writes in the body of a record of a thing that is made of parts. */
interface Body {
  /** Length, width and height in metres, from the sources and not from the model. */
  size?: readonly [number, number, number];
  known?: readonly string[];
  guessed?: readonly string[];
  /** The same two for a thing that somebody measured or computed: where it came from, and what was chosen. */
  measured?: readonly string[];
  computed?: readonly string[];
  disputes?: readonly unknown[];
  chosen?: readonly string[];
  /** How sure each side is, and the inside. A side that nobody knows is still modelled, and said to be a guess. */
  sides?: Readonly<Record<string, string>>;
}

/** What has to be said of each side. The sides are told as somebody sees them who stands in its front and looks out. */
const TOLD = [...SIDES, 'inside'] as const;
const SURE = ['measured', 'worked out', 'disputed', 'guess'];
/** How much of a side may be holes. A little is always seen through the joints of a rough model. */
const HOLES = 0.02;

const said = (n: number): string => n.toLocaleString('en-GB');
const long = (n: number): string => `${n.toFixed(n < 10 ? 2 : 1)} m`;

/** Reads the folder of an asset and says in plain words what keeps it from being good enough. Nothing means it is. */
export async function check(folder: string): Promise<Wrong[]> {
  const wrong: Wrong[] = [];
  const no = (rule: number, says: string) => wrong.push({ rule, says });
  const at = join(folder, 'asset.json');
  if (!existsSync(at))
    return [{ rule: 1, says: 'There is no asset.json. Copy one from another asset and change it.' }];
  let a: Thing;
  try {
    a = JSON.parse(readFileSync(at, 'utf8'));
  } catch (e) {
    return [{ rule: 1, says: `asset.json cannot be read: ${(e as Error).message}` }];
  }
  const body = (a.body ?? {}) as Body;

  // 1. it says what it is
  if (a.id !== `assets/${basename(folder)}`)
    no(1, `Its id is "${a.id}". It should be "assets/${basename(folder)}", after its folder.`);
  for (const k of ['kind', 'name', 'about', 'sure'] as const) if (!a[k]) no(1, `asset.json has no "${k}".`);

  // 2. where and when
  const region = a.regions?.find((r) => r.role === 'at')?.region;
  let [from, to] = [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY];
  if (!region) no(2, 'It has no region with the role "at", so nobody can come to it.');
  else {
    const place = region.place as { at?: readonly number[]; radius?: number | string };
    if (!place.at) no(2, 'Its place has no point.');
    if (place.radius === undefined) no(2, 'Its place has no radius, so nobody knows how much room it takes.');
    try {
      if (region.time[0] !== null) from = yearOf(moment(region.time[0]));
      if (region.time[1] !== null) to = yearOf(moment(region.time[1])) + 1;
    } catch (e) {
      no(2, (e as Error).message);
    }
    if (region.in === 'earth' && a.facing === undefined && !a.form)
      no(2, 'It does not say which way it faces. Give "facing" in degrees from north through east.');
  }

  // 3. where it is known from
  const list = JSON.parse(readFileSync(join(import.meta.dirname, '../../content/sources.json'), 'utf8'));
  if (!a.sources?.length) no(3, 'It names no source.');
  for (const s of a.sources ?? []) {
    const id = typeof s === 'string' ? s : s.source;
    if (!list[id]) no(3, `The source "${id}" is not in content/sources.json.`);
  }

  // 4. what is known and what is a guess
  const { known, measured, computed, disputes, guessed, chosen } = body;
  if (![known, measured, computed, disputes].some((l) => l?.length))
    no(4, 'It does not say what is known. Put sentences under "known" in its body.');
  if (!guessed?.length && !chosen?.length)
    no(4, 'It does not say what is guessed. If nothing is, say so in one sentence under "guessed".');

  // land, water and worlds have no model. A form draws them, from numbers that change through time
  const drawn = a.files?.model ? undefined : await formOf(a);
  if (a.form || drawn) {
    if (!drawn) no(10, `There is no form "${a.form}" in content/forms.`);
    else for (const says of byForm(a, drawn)) no(10, says);
    return wrong;
  }

  // 9. it is whole, and says what is known of each side
  const untold = TOLD.filter((side) => !SURE.includes(body.sides?.[side] ?? ''));
  if (untold.length)
    no(
      9,
      `It does not say how sure its ${listed(untold)} ${untold.length > 1 ? 'are' : 'is'}. Put "measured", "worked out", "disputed" or "guess" for each under "sides".`,
    );

  // the model, in its three grades
  const file = a.files?.model;
  if (!file || !existsSync(join(folder, file))) {
    no(5, 'It has no model. Name a .glb or a make.ts under "files".');
    return wrong;
  }
  const grades: Built[] = [];
  let lines: Line[] = [];
  try {
    if (file.endsWith('.glb')) {
      const raw = readFileSync(join(folder, file));
      if (raw.length > MOST.bytes)
        no(8, `The model is ${said(raw.length)} bytes. ${said(MOST.bytes)} is the most.`);
      const m = model(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
      for (const l of m.left) no(7, l);
      const table = a.files?.life ? join(folder, a.files.life) : undefined;
      if (!table || !existsSync(table))
        no(6, 'It has no life.csv, so nobody knows when its parts came and went.');
      else lines = lives(readFileSync(table, 'utf8'));
      const names = m.parts.map((p) => p.name);
      const twice = names.find((n, i) => names.indexOf(n) !== i);
      if (twice) no(6, `Two parts are called "${twice}". Each needs a name of its own.`);
      const without = lines.length ? names.filter((n) => !lineFor(lines, n)) : [];
      if (without.length)
        no(6, `${without.length} parts are not in life.csv, such as "${without.slice(0, 3).join('", "')}".`);
      for (const l of lines) {
        const fits = names.some((n) => lineFor([l], n));
        if (!fits) no(6, `life.csv speaks of "${l.part}", but no part of the model is called that.`);
        if (!SURE.includes(l.sure)) no(4, `life.csv does not say how sure the years of "${l.part}" are.`);
      }
      const life = (n: string) => {
        const l = lineFor(lines, n);
        return l ? lifeFrom(l) : { set: Number.isFinite(from) ? from : -1e8 };
      };
      for (const g of [0, 1, 2] as const) grades.push(build(m, life, g));
    } else {
      const { make } = (await import(pathToFileURL(join(folder, file)).href)) as { make(g: Grade): Built };
      for (const g of [0, 1, 2] as const) grades.push(make(g));
    }
  } catch (e) {
    no(5, (e as Error).message);
    return wrong;
  }

  // 5. true size, and the same shape in every grade
  const boxes = grades.map(boxOf);
  const [fine] = boxes as [Box];
  const names = ['long', 'wide', 'high'] as const;
  if (!body.size)
    no(5, 'It does not give its size. Put length, width and height in metres under "size", from a source.');
  else
    for (const [k, n] of names.entries()) {
      const is = fine.high[k]! - fine.low[k]!;
      if (Math.abs(is - body.size[k]!) > Math.max(0.05, body.size[k]! * 0.03))
        no(5, `The model is ${long(is)} ${n}, but asset.json says ${long(body.size[k]!)}.`);
    }
  const reach = Math.hypot(...[0, 1].map((k) => Math.max(-fine.low[k]!, fine.high[k]!)));
  const place = region?.place as { radius?: number | string } | undefined;
  if (place?.radius !== undefined && reach > metres(place.radius) * 1.25)
    no(2, `It reaches ${long(reach)} from its middle, but its place has a radius of ${place.radius}.`);
  for (const g of [1, 2]) {
    const b = boxes[g]!;
    const off = Math.max(
      ...[0, 1, 2].flatMap((k) => [Math.abs(b.low[k]! - fine.low[k]!), Math.abs(b.high[k]! - fine.high[k]!)]),
    );
    if (off > Math.max(0.15, reach * 0.02))
      no(
        8,
        `From far away it is ${long(off)} larger or smaller than from close by. The change would be seen.`,
      );
    if (grades[g]!.parts !== grades[0]!.parts)
      no(8, 'It does not have the same parts from far away as from close by.');
  }

  const open = holes(grades[2]!, ROW);
  for (const side of SIDES)
    if (open[side] > HOLES)
      no(
        9,
        `Its ${side} is not closed: one looks into it. Model all sides, also those that this universe does not show yet.`,
      );

  // 6. how it changes
  const rows = grades[0]!.rows;
  let [early, late] = [0, 0];
  let backwards = 0;
  for (let i = 0; i < rows.length; i += ROW) {
    const [set, gone, back] = [rows[i + 4]!, rows[i + 5]!, rows[i + 6]!];
    if (set < from - 0.01) early++;
    if (set > to || (gone < 1e8 && gone > to + 1)) late++;
    if (gone < set || back < gone) if (!(gone >= 1e8 && back < 1e8)) backwards++;
    if (gone >= 1e8 && back < 1e8) backwards++;
  }
  if (early) no(6, `${said(early)} parts come before the asset begins, in ${region?.time[0]}.`);
  if (late) no(6, `${said(late)} parts come or go after the asset ends.`);
  if (backwards) no(6, `${said(backwards)} parts go before they come, or come back without having gone.`);

  // 7. clean shapes
  const { corners, threes } = grades[0]!;
  let [away, bad] = [0, 0];
  for (let i = 0; i < threes.length; i += 3) {
    const [p, q, r] = [threes[i]! * 8, threes[i + 1]! * 8, threes[i + 2]! * 8];
    const u = [0, 1, 2].map((k) => corners[q + k]! - corners[p + k]!) as [number, number, number];
    const v = [0, 1, 2].map((k) => corners[r + k]! - corners[p + k]!) as [number, number, number];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]] as const;
    const d = n[0] * corners[p + 3]! + n[1] * corners[p + 4]! + n[2] * corners[p + 5]!;
    if (Number.isNaN(d)) bad++;
    else if (d < 0) away++;
  }
  const all = threes.length / 3;
  if (bad) no(7, `${said(bad)} faces have a corner without a place.`);
  if (away > all * 0.01)
    no(
      7,
      `${said(away)} of ${said(all)} faces are inside out. In Blender, choose Mesh, Normals, Recalculate Outside.`,
    );

  // 8. not more than is needed
  const more = Math.max(1, (reach / 30) ** 2);
  for (const [g, b] of grades.entries()) {
    const most = MOST.triangles[g]! * more;
    const has = b.threes.length / 3;
    const where = ['close by', 'some way off', 'far away'][g];
    if (has > most)
      no(8, `Seen from ${where} it has ${said(has)} triangles. ${said(Math.round(most))} is the most.`);
  }
  return wrong;
}

/** The form that a record names, or else the one for its kind. */
async function formOf(a: Thing): Promise<Form | undefined> {
  const all = join(import.meta.dirname, '../../content/forms');
  for (const name of a.form ? [a.form] : readdirSync(all)) {
    const file = ['form.ts', `${name}.ts`].map((n) => join(all, name, n)).find(existsSync);
    if (!file) continue;
    const { default: form } = (await import(pathToFileURL(file).href)) as { default?: Form };
    if (form && (a.form || form.draws?.includes(a.kind))) return form;
  }
  return undefined;
}

/** What is wrong with a thing that a form draws: whether the form gets the numbers it asks for. */
function byForm(a: Thing, form: Form): string[] {
  const asks = Object.entries(form.asks ?? {});
  const has = a.numbers ?? {};
  return [
    ...asks
      .filter(([k, q]) => !(k in has) && q.usual === undefined)
      .map(([k, q]) => `It has no number "${k}". ${q.about}.`),
    ...Object.keys(has)
      .filter((k) => !asks.some(([n]) => n === k))
      .map((k) => `The form "${form.id}" does not know the number "${k}".`),
    ...asks.flatMap(([k, { least = Number.NEGATIVE_INFINITY, most = Number.POSITIVE_INFINITY }]) => {
      const track = has[k];
      if (track === undefined) return [];
      const values = typeof track === 'number' ? [track] : track.keys.map(([, v]) => v);
      return values.some((v) => v < least || v > most)
        ? [`Its number "${k}" has to be from ${least} to ${most}.`]
        : [];
    }),
  ];
}

/** What a person should know of an asset that meets the standard: which of its sides are not certain. */
export function unsure(folder: string): string[] {
  const a = JSON.parse(readFileSync(join(folder, 'asset.json'), 'utf8')) as Thing;
  const sides = (a.body as Body | undefined)?.sides ?? {};
  const of = (sure: string) => TOLD.filter((side) => sides[side] === sure);
  const say = (sure: string, one: string, more: string) =>
    of(sure).length ? [`Its ${listed(of(sure))} ${of(sure).length > 1 ? more : one}.`] : [];
  return [...say('guess', 'is a guess', 'are guesses'), ...say('disputed', 'is disputed', 'are disputed')];
}

const listed = (names: readonly string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

interface Box {
  low: number[];
  high: number[];
}

/** The room that a thing takes when all of its parts stand in their places. */
function boxOf(b: Built): Box {
  const [low, high] = [
    [1e9, 1e9, 1e9],
    [-1e9, -1e9, -1e9],
  ] as [number[], number[]];
  for (let i = 0; i < b.corners.length; i += 8) {
    const row = b.corners[i + 7]! * ROW;
    for (let k = 0; k < 3; k++) {
      const v = b.corners[i + k]! + b.rows[row + k]!;
      if (v < low[k]!) low[k] = v;
      if (v > high[k]!) high[k] = v;
    }
  }
  return { low, high };
}
