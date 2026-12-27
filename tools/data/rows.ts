import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { threadId } from 'node:worker_threads';
import { gunzipSync, inflateRawSync } from 'node:zlib';
import type { Row, Value } from './sums.ts';

type Fetched = Extract<RowsAt, { readonly fetch: string }>;
/** Where the rows of a set are: in a file beside its recipe, or at an address with the hash that the file must have. */
export type RowsAt =
  | { readonly file: string; readonly inside?: string; readonly made?: string }
  /** `made` is the program that made the file, if it is not as it was found. */
  | { readonly fetch: string; readonly sha256: string; readonly inside?: string; readonly made?: string };

/** Where files are kept that were fetched, and the address of our own copies of them. */
export interface Stores {
  readonly cache: string;
  readonly copies?: string;
}

/** What a file is called where it comes from. */
const nameOf = ({ fetch }: Fetched): string => new URL(fetch).pathname.replace(/\/content$/, '');
/** What our copy of it is called: its hash, so that it can never become another file, and what kind of file it is. */
export const copyOf = (rows: Fetched): string => rows.sha256 + extname(nameOf(rows));

export const hashOf = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

/** Asks a server. One that is busy is asked again, and one that refuses is heard out, so that somebody can act on it. */
async function answerOf(url: string, { tries = 4, wait = 5000 } = {}): Promise<Response> {
  for (let i = 1; ; i++) {
    const answer = await fetch(url);
    if (answer.ok) return answer;
    const words = (await answer.text())
      .replace(/<(style|script)[\s\S]*?<\/\1>|<[^>]*>/g, ' ')
      .replace(/\s+/g, ' ');
    if ((answer.status !== 429 && answer.status < 500) || i >= tries)
      throw new Error(`${url} answers ${answer.status}: ${words.trim().slice(0, 300)}`);
    const later = Number(answer.headers.get('retry-after')) * 1000;
    await new Promise((ok) => setTimeout(ok, Math.min(60_000, later || wait * i)));
  }
}

/** A file from an address. It is refused if it has another hash, because then somebody may have changed the numbers. */
async function got(url: string, sha256: string): Promise<Uint8Array> {
  const answer = await answerOf(url);
  const bytes = new Uint8Array(await answer.arrayBuffer());
  const hash = hashOf(bytes);
  if (hash !== sha256) throw new Error(`${url} is not the file that the recipe names. Its hash is ${hash}.`);
  return bytes;
}

/**
 * The bytes of a file that is too large for the repository. They are fetched once. Our own copy is asked for first, so
 * that a build does not depend on the source being there, and does not burden it. Without one, the source is asked.
 */
async function fetched(rows: Fetched, { cache, copies }: Stores): Promise<Uint8Array> {
  const { fetch: url, sha256 } = rows;
  const at = join(cache, sha256);
  if (existsSync(at)) return readFileSync(at);
  const no: string[] = [];
  for (const from of new Set(copies ? [`${copies}/${copyOf(rows)}`, url] : [url])) {
    try {
      const bytes = await got(from, sha256);
      mkdirSync(cache, { recursive: true });
      // two sets that are made side by side can need the same file
      const part = `${at}.${threadId}.part`;
      writeFileSync(part, bytes);
      renameSync(part, at);
      return bytes;
    } catch (e) {
      const { message, cause } = e as Error;
      no.push(cause ? `${from}: ${(cause as Error).message}` : message);
    }
  }
  throw new Error(no.join('\n'));
}

/** One file out of a zip. */
export function unzip(zip: Uint8Array, inside: string): Uint8Array {
  const b = Buffer.from(zip.buffer, zip.byteOffset, zip.byteLength);
  const end = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  if (end < 0) throw new Error('This is not a zip');
  let at = b.readUInt32LE(end + 16);
  const names: string[] = [];
  for (let i = b.readUInt16LE(end + 10); i > 0; i--) {
    const [way, packed, long] = [b.readUInt16LE(at + 10), b.readUInt32LE(at + 20), b.readUInt16LE(at + 28)];
    const name = b.toString('utf8', at + 46, at + 46 + long).replaceAll('\\', '/');
    if (name === inside) {
      const own = b.readUInt32LE(at + 42);
      const from = own + 30 + b.readUInt16LE(own + 26) + b.readUInt16LE(own + 28);
      const part = b.subarray(from, from + packed);
      return way === 0 ? part : inflateRawSync(part);
    }
    names.push(name);
    at += 46 + long + b.readUInt16LE(at + 30) + b.readUInt16LE(at + 32);
  }
  throw new Error(`There is no "${inside}" in the zip. It has ${names.slice(0, 20).join(', ')}`);
}

/** One file out of a tar. */
export function untar(tar: Uint8Array, inside: string): Uint8Array {
  const text = (at: number, long: number): string =>
    new TextDecoder().decode(tar.subarray(at, at + long)).replace(/\0.*$/s, '');
  const names: string[] = [];
  for (let at = 0; at + 512 <= tar.length && tar[at]; ) {
    const [name, size] = [text(at, 100), Number.parseInt(text(at + 124, 12), 8)];
    if (name === inside) return tar.subarray(at + 512, at + 512 + size);
    names.push(name);
    at += 512 + Math.ceil(size / 512) * 512;
  }
  throw new Error(`There is no "${inside}" in the tar. It has ${names.slice(0, 20).join(', ')}`);
}

/** The file that a recipe names, unpacked. */
export async function bytesOf(
  rows: RowsAt,
  folder: string,
  stores: Stores,
): Promise<{ bytes: Uint8Array; name: string }> {
  let bytes: Uint8Array;
  let name: string;
  if ('file' in rows) {
    bytes = readFileSync(join(folder, rows.file));
    name = rows.file;
  } else {
    bytes = await fetched(rows, stores);
    name = nameOf(rows);
  }
  if (rows.inside) {
    bytes = /\.(tgz|tar\.gz)$/.test(name) ? untar(gunzipSync(bytes), rows.inside) : unzip(bytes, rows.inside);
    name = rows.inside;
  }
  if (name.endsWith('.gz')) {
    bytes = gunzipSync(bytes);
    name = name.slice(0, -3);
  }
  return { bytes, name };
}

const NUMBER = /^-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i;
/** Numbers become numbers, but `007` stays as it is, because it is a name. */
const read = (text: string): Value =>
  text === '' ? undefined : NUMBER.test(text) && !/^-?0\d/.test(text) ? Number(text) : text;

/** Goes through a table row by row. `line` is where the row begins in the file, so that a reader can find it again. */
export function* csv(text: string, mark = ','): Generator<{ line: number; cells: string[] }> {
  let [at, line] = [text.charCodeAt(0) === 0xfeff ? 1 : 0, 1];
  while (at < text.length) {
    const first = line;
    const cells: string[] = [];
    for (;;) {
      let cell = '';
      if (text[at] === '"') {
        for (at++; ; at++) {
          const end = text.indexOf('"', at);
          if (end < 0) throw new Error(`Line ${first}: a quotation mark is not closed`);
          cell += text.slice(at, end);
          at = end + 1;
          if (text[at] !== '"') break;
          cell += '"';
        }
        for (const c of cell) if (c === '\n') line++;
      } else {
        const from = at;
        while (at < text.length && text[at] !== mark && text[at] !== '\n' && text[at] !== '\r') at++;
        cell = text.slice(from, at).trim();
      }
      cells.push(cell);
      if (text[at] !== mark) break;
      at++;
    }
    if (text[at] === '\r') at++;
    if (at < text.length && text[at] !== '\n') {
      throw new Error(`Line ${first}: a cell does not end where it should`);
    }
    at++;
    line++;
    if (cells.length > 1 || cells[0]) yield { line: first, cells };
  }
}

/** Rings of longitude and latitude, one number after the other. */
export type Rings = readonly (readonly number[])[];
/** A row, where it was, and its outline if the file has shapes. */
export interface Lined {
  readonly line: number;
  readonly row: Row;
  readonly shape?: Rings;
  /** Its way over the ground, if the file has lines: longitude and latitude, one after the other. */
  readonly path?: readonly number[];
}
export interface Table {
  readonly columns: readonly string[];
  readonly rows: Iterable<Lined>;
}

/** Reads any table that is known here: csv, tsv, a list in JSON, GeoJSON and TopoJSON. */
export function tableOf(bytes: Uint8Array, name: string): Table {
  const text = new TextDecoder().decode(bytes);
  if (/\.(csv|tsv|txt)$/.test(name)) return fromLines(text, name);
  const data = JSON.parse(text) as unknown;
  const list: readonly Lined[] = Array.isArray(data)
    ? data.map((row: Row, i) => ({ line: i + 1, row }))
    : (data as { type?: string }).type === 'Topology'
      ? fromTopology(data as Topology)
      : (data as GeoJson).features.map((f, i) => ({
          line: i + 1,
          row: { ...f.properties, ...(f.id !== undefined && { id: f.id }) },
          shape: ringsOf(f.geometry),
          ...(f.geometry?.type === 'LineString' && { path: (f.geometry.coordinates as number[][]).flat() }),
        }));
  return { columns: [...new Set(list.flatMap((l) => Object.keys(l.row)))], rows: list };
}

function fromLines(text: string, name: string): Table {
  const comma = text.slice(0, text.indexOf('\n')).includes(',');
  const lines = csv(text, name.endsWith('.tsv') || !comma ? '\t' : ',');
  const first = lines.next();
  if (first.done) throw new Error(`${name} is empty`);
  const columns = first.value.cells;
  return {
    columns,
    rows: (function* () {
      for (const { line, cells } of lines) {
        if (cells.length !== columns.length) {
          throw new Error(`Line ${line} has ${cells.length} cells, and there are ${columns.length} columns`);
        }
        const row: Record<string, Value> = {};
        for (let i = 0; i < columns.length; i++) row[columns[i]!] = read(cells[i]!);
        yield { line, row };
      }
    })(),
  };
}

interface Geometry {
  readonly type: string;
  readonly coordinates: unknown;
}
interface GeoJson {
  readonly features: readonly { id?: string | number; properties: Row; geometry: Geometry | null }[];
}
function ringsOf(g: Geometry | null): Rings {
  if (!g || !/Polygon$/.test(g.type)) return [];
  const many =
    g.type === 'MultiPolygon' ? (g.coordinates as number[][][][]) : [g.coordinates as number[][][]];
  return many.flat().map((ring) => ring.flat());
}

interface Topology {
  readonly transform?: { readonly scale: [number, number]; readonly translate: [number, number] };
  readonly arcs: readonly (readonly [number, number][])[];
  readonly objects: Record<
    string,
    { geometries: readonly { type: string; id?: string | number; properties?: Row; arcs?: unknown }[] }
  >;
}
/** The rows of every layer, with the name of the layer in the column `layer`. */
function fromTopology({ transform, arcs, objects }: Topology): Lined[] {
  const { scale, translate } = transform ?? { scale: [1, 1], translate: [0, 0] };
  const lines = arcs.map((arc) => {
    let [x, y] = [0, 0];
    return arc.map(([a, b]) => {
      [x, y] = transform ? [x + a, y + b] : [a, b];
      return [x * scale[0] + translate[0], y * scale[1] + translate[1]] as const;
    });
  });
  const ring = (list: readonly number[]): number[] =>
    list.flatMap((n, i) => {
      const line = n < 0 ? [...lines[~n]!].reverse() : lines[n]!;
      return (i ? line.slice(1) : line).flat();
    });
  let line = 0;
  return Object.entries(objects).flatMap(([layer, { geometries }]) =>
    geometries.map((g) => {
      const parts =
        g.type === 'MultiPolygon' ? (g.arcs as number[][][]).flat() : ((g.arcs ?? []) as number[][]);
      const row = { ...g.properties, layer, ...(g.id !== undefined && { id: g.id }) };
      return { line: ++line, row, shape: /Polygon$/.test(g.type) ? parts.map(ring) : [] };
    }),
  );
}
