import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { type Cell, cellAt, cellName, parentOf, type Vec3 } from '@hkp/contract';
import {
  FIELDS,
  type FieldLine,
  type FieldsFile,
  type Grid,
  MARGIN,
  nearestIn,
  type Part,
  readFieldPage,
  readGrid,
  spotIn,
  valueIn,
  WIDE,
} from '@hkp/data';
import type { Under } from './tiles.ts';

export const readFields = (out: string): FieldsFile =>
  existsSync(join(out, 'fields.json'))
    ? JSON.parse(readFileSync(join(out, 'fields.json'), 'utf8'))
    : { format: FIELDS, fields: {} };

/** Writes a file under a name that has its hash in it, unless it is there. */
export function put(out: string, name: string, bytes: Uint8Array, end: string): string {
  const file = `${name}.${createHash('sha256').update(bytes).digest('hex').slice(0, 16)}.${end}`;
  mkdirSync(dirname(join(out, file)), { recursive: true });
  if (!existsSync(join(out, file))) writeFileSync(join(out, file), bytes);
  return file;
}

/** What was built before, read back from its files. */
export class Before {
  readonly #out: string;
  readonly #lines: ReadonlyMap<string, FieldLine>;
  readonly #levels: Map<number, number | undefined>;
  readonly #grids = new Map<string, Grid>();
  readonly #most: number;
  constructor(out: string, lines: readonly FieldLine[], most = 64) {
    this.#most = most;
    this.#out = out;
    this.#lines = new Map(lines.map((l) => [cellName(l.cell), l]));
    this.#levels = new Map(lines.map((l) => [l.cell.level, undefined]));
  }
  line(cell: Cell): FieldLine | undefined {
    return this.#lines.get(cellName(cell));
  }
  /** The finest tile that holds a cell, or is it. */
  best(cell: Cell): FieldLine | undefined {
    for (let c = cell; ; c = parentOf(c)) {
      const l = this.line(c);
      if (l || !c.level) return l;
    }
  }
  grid(line: FieldLine): Grid {
    const name = cellName(line.cell);
    let g = this.#grids.get(name);
    if (!g) {
      g = readGrid(read(this.#out, line.part));
      this.#grids.set(name, g);
      for (const old of this.#grids.keys()) {
        if (this.#grids.size <= this.#most) break;
        this.#grids.delete(old);
      }
    }
    return g;
  }
  /** What 1 is worth in the tiles of a level, if there are any. All tiles of a level have the same step. */
  stepAt(level: number): number | undefined {
    if (!this.#levels.has(level)) return undefined;
    const kept = this.#levels.get(level);
    if (kept) return kept;
    const step = this.grid([...this.#lines.values()].find((l) => l.cell.level === level)!).step;
    this.#levels.set(level, step);
    return step;
  }
  /**
   * The numbers that a tile of this level already has at a crossing of its net, if one of those that meet there is one.
   * `beside` are directions a little to all sides of the crossing.
   */
  sameLevel(level: number, beside: readonly Vec3[], at: Vec3): readonly number[] | undefined {
    if (!this.#levels.has(level)) return undefined;
    for (const up of beside) {
      const line = this.line(cellAt(up, level));
      if (!line) continue;
      const { bands } = this.grid(line);
      const [i, j] = spotIn(line.cell, at).map(Math.round) as [number, number];
      return bands.map((list) => list[(j + MARGIN) * WIDE + i + MARGIN]!);
    }
    return undefined;
  }
  /** Its numbers in any direction. The same direction always gives the same, whichever tile asks. */
  under(finest: number, nearest = false): Under {
    const read = nearest ? nearestIn : valueIn;
    return (up: Vec3, out: Float64Array): void => {
      const line = this.best(cellAt(up, finest));
      if (!line) {
        out.fill(Number.NaN);
        return;
      }
      const { step, bands } = this.grid(line);
      const [i, j] = spotIn(line.cell, up);
      for (let b = 0; b < out.length; b++) out[b] = read(bands[b]!, step, i, j);
    };
  }

  /** Every tile that the directory of a field names. */
  static lines(out: string, id: string): FieldLine[] {
    const all = new Map<string, FieldLine>();
    for (const page of pagesOf(out, id)) for (const l of page.lines) all.set(cellName(l.cell), l);
    return [...all.values()];
  }
  /** Every file that a field needs. */
  static files(out: string, id: string): ReadonlySet<string> {
    const files = new Set([rootOf(out, id)[0]]);
    for (const { lines, pages } of pagesOf(out, id))
      for (const { part } of [...lines, ...pages]) files.add(part[0]);
    return files;
  }
}

const read = (out: string, [file, at, size]: Part): Uint8Array =>
  gunzipSync(readFileSync(join(out, file)).subarray(at, at + size));
const rootOf = (out: string, id: string): Part => readFields(out).fields[id]!.root;
function* pagesOf(out: string, id: string) {
  const root = readFieldPage(read(out, rootOf(out, id)));
  yield root;
  for (const { part } of root.pages) yield readFieldPage(read(out, part));
}
