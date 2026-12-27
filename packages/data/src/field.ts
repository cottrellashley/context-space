import { type Cell, cellAt, cellName, parentOf, type Vec3, type Wanted } from '@hkp/contract';
import { Outdated } from './block.ts';
import { type Columns, readColumns } from './columns.ts';
import type { Source } from './files.ts';
import { above, type Grid, grainOf, HOLE, holds, levelFor, readGrid, spotIn, valueIn, WIDE } from './grid.ts';
import type { Written } from './times.ts';
import { type Get, Gone, getFrom, open, type Part, Recent } from './wire.ts';

/**
 * What the tools for measured maps write and the reader reads.
 *
 * `fields.json` is the only file whose name stays the same. It names each field and the first page of its directory. That
 * page has the tiles that are seen from far off, and says in which page every other tile is. So any tile is four trips
 * from nothing: `fields.json`, the first page, a page under it, and the tile. Asking for the next one takes one or two.
 *
 * What the directory says of a tile is not in the tile itself. When finer tiles are added later, the old ones are still true
 * and stay as they are, byte for byte. Only what is known of how far off they are changes.
 */
export const FIELDS = 'fields@1';
/** The first page of a directory has the tiles of all levels up to this one. */
export const TOP = 3;

/** One source of a field. A field can have several, each finer than the last and for a smaller part of the globe. */
export interface Layer {
  readonly id: string;
  readonly name: string;
  readonly source: Source;
  /** What somebody has to know before they rely on it. */
  readonly mind?: string;
  /** How far off the source itself says that it is, in the unit of the field. */
  readonly off: number;
  /** The finest level that was made of it. */
  readonly finest: number;
  readonly tiles: number;
  readonly bytes: number;
  /**
   * The hash of the numbers that it was made from, of the way in which it was made, and of what it lies over. Finer levels
   * do not change it.
   */
  readonly of: string;
}

export interface FieldAbout {
  readonly name: string;
  readonly about: string;
  readonly subjects: readonly string[];
  /** The globe that it lies on. */
  readonly in: string;
  readonly radius: number;
  /** What was measured, and in what. */
  readonly of: string;
  readonly unit?: string;
  readonly bands: readonly string[];
  readonly from: Written;
  readonly to: Written;
  readonly layers: readonly Layer[];
  readonly root: Part;
}
export interface FieldsFile {
  readonly format: typeof FIELDS;
  readonly fields: Readonly<Record<string, FieldAbout>>;
}

/** What the directory knows of a tile. */
export interface FieldLine {
  readonly cell: Cell;
  /** No number of its sources is further than this from what the tile says at that place. */
  readonly error: number;
  /** Nothing that was measured in it, and nothing that it says, is below or above these. */
  readonly least: number;
  readonly most: number;
  /** Which of the layers it was made from. */
  readonly layer: number;
  readonly part: Part;
  /** How many bytes it takes once it is unpacked. */
  readonly room: number;
}

/** A tile that is ready to be drawn. */
export interface FieldTile extends FieldLine {
  /** One list for each band, `WIDE` numbers along each side, and not a number where nothing was measured. */
  readonly bands: readonly Float32Array[];
  /** The smallest difference that is kept. All numbers are whole ones times this. */
  readonly step: number;
  /** `of` of the layer that it was made from. Tiles of a source that was corrected later have another one. */
  readonly of: string;
}

/** A page of the directory, in the order in which cells lie inside each other. */
export interface FieldPage {
  readonly lines: readonly FieldLine[];
  /** In the first page: which cells have a page of their own. */
  readonly pages: readonly { readonly cell: Cell; readonly part: Part }[];
}

/**
 * Cells in the order in which a line runs through them: each one comes before all that it holds, and those come before
 * whatever lies beside it.
 */
export function inOrder(a: Cell, b: Cell): number {
  if (a.face !== b.face) return a.face - b.face;
  const level = Math.min(a.level, b.level);
  const [p, q] = [above(a, level), above(b, level)];
  if (p.x === q.x && p.y === q.y) return a.level - b.level;
  // the highest bit in which they differ decides, and y before x if it is the same bit in both
  const [x, y] = [p.x ^ q.x, p.y ^ q.y];
  return x > y && (x ^ y) > y ? p.x - q.x : p.y - q.y;
}

const cellOf = (c: Columns, i: number): Cell => ({
  ...{ face: c.face![i]!, level: c.level![i]! },
  ...{ x: c.x![i]!, y: c.y![i]! },
});

export function readFieldPage(bytes: Uint8Array): FieldPage {
  const { head, columns: c } = readColumns<{ files: readonly string[]; pages: number }>(bytes);
  const all = Array.from(c.face!, (_, i) => {
    const part: Part = [head.files[c.file![i]!]!, c.at![i]!, c.size![i]!, c.check![i]!];
    return { i, cell: cellOf(c, i), part };
  });
  const tiles = all.length - head.pages;
  return {
    pages: all.slice(tiles).map(({ cell, part }) => ({ cell, part })),
    lines: all.slice(0, tiles).map(({ i, ...rest }) => ({
      ...{ ...rest, error: c.error![i]!, least: c.least![i]!, most: c.most![i]! },
      ...{ layer: c.layer![i]!, room: c.room![i]! },
    })),
  };
}

/** One measured map of a globe, read a little at a time. */
export class Field {
  readonly id: string;
  readonly #fields: Fields;
  readonly #pages = new Recent<FieldPage>(256);
  /** Only for whoever asks for single numbers, which mostly lie near each other. */
  readonly #grids = new Recent<Grid>(32);
  constructor(id: string, fields: Fields) {
    this.id = id;
    this.#fields = fields;
  }
  get about(): FieldAbout {
    return this.#fields.file.fields[this.id]!;
  }
  /** How far apart the numbers of a level are, in metres. */
  grain(level: number): number {
    return grainOf(level, this.about.radius);
  }
  /** The level on which the numbers are no further apart than this many metres. */
  levelFor(grain: number): number {
    return levelFor(grain, this.about.radius);
  }

  #page(part: Part, stop?: AbortSignal): Promise<FieldPage> {
    return this.#pages.get(part.join(' '), async () => readFieldPage(await this.#fields.open(part, stop)));
  }
  /**
   * The best tile for a cell: its own, or the finest one that holds it. When there is none of its own, a finer one would say
   * nothing more than is known.
   */
  async line(cell: Cell, stop?: AbortSignal): Promise<FieldLine | undefined> {
    // a newer directory can have left the field out
    if (!this.about) return undefined;
    const root = await this.#page(this.about.root, stop);
    // a page has all that lies in its cell, and all that its cell lies in
    const page = cell.level > TOP && root.pages.find((p) => holds(p.cell, cell) || holds(cell, p.cell));
    const { lines } = page ? await this.#page(page.part, stop) : root;
    return lines.reduce<FieldLine | undefined>(
      (best, l) => (holds(l.cell, cell) && l.cell.level >= (best?.cell.level ?? 0) ? l : best),
      undefined,
    );
  }
  /**
   * What it costs to have the tile of a line. Until it comes, the tile of the cell that holds it is shown, and `until` is
   * the `cellName` of that one. There is always one, but for the six that nothing holds.
   */
  cost(line: FieldLine): Pick<Wanted, 'bytes' | 'room' | 'needs' | 'until'> {
    const room = this.about.bands.length * WIDE * WIDE * 4;
    return {
      ...{ bytes: line.part[2], room: line.room + room, needs: [] },
      ...(line.cell.level > 0 && { until: cellName(parentOf(line.cell)) }),
    };
  }
  /**
   * Whether a tile still belongs to what is known now. It does when finer ones were added, and does not when its source was
   * corrected. A tile that does not stand must not lie beside one that does, because their edges do not meet.
   */
  stands(tile: Pick<FieldTile, 'of'>): boolean {
    return !!this.about?.layers.some((l) => l.of === tile.of);
  }
  async grid(line: FieldLine, stop?: AbortSignal): Promise<Grid> {
    const grid = readGrid(await this.#fields.open(line.part, stop));
    if (cellName(grid.cell) !== cellName(line.cell))
      throw new Error(`This is not the tile ${cellName(line.cell)}`);
    return grid;
  }
  /** The best tile for a cell, ready to be drawn. */
  tile(cell: Cell, stop?: AbortSignal): Promise<FieldTile | undefined> {
    // a cell means the same in an old directory and in a new one, so a newer one can take over at any time
    return this.#fields.fresh(async () => {
      const line = await this.line(cell, stop);
      if (!line) return undefined;
      const { step, bands } = await this.grid(line, stop);
      return {
        ...line,
        ...{ of: this.about.layers[line.layer]!.of, step },
        bands: bands.map((list) => Float32Array.from(list, (v) => (v === HOLE ? Number.NaN : v * step))),
      };
    });
  }
  /** The numbers in one direction, one for each band, as fine as `level` or as fine as there is. */
  value(
    up: Vec3,
    level = 30,
  ): Promise<{ readonly is: readonly number[]; readonly line: FieldLine } | undefined> {
    return this.#fields.fresh(async () => {
      const line = await this.line(cellAt(up, level));
      if (!line) return undefined;
      const { step, bands } = await this.#grids.get(line.part.join(' '), () => this.grid(line));
      const [i, j] = spotIn(line.cell, up);
      return { line, is: bands.map((list) => valueIn(list, step, i, j)) };
    });
  }
}

/** All measured maps. */
export class Fields {
  file: FieldsFile;
  /**
   * Called when a newer directory has taken the place of the old one, and before any tile of it is given out. Whoever keeps
   * tiles then asks `stands` for each, and lets go of those that do not.
   */
  renewed: () => void = () => undefined;
  readonly #get: Get;
  readonly #all = new Map<string, Field>();
  constructor(file: FieldsFile, get: Get) {
    if (file.format !== FIELDS) throw new Error(`Not fields that this can read: ${file.format}`);
    this.file = file;
    this.#get = get;
  }
  static async open(folder: string): Promise<Fields> {
    const get = getFrom(folder);
    return new Fields(await Fields.#read(get), get);
  }
  static async #read(get: Get): Promise<FieldsFile> {
    return JSON.parse(new TextDecoder().decode(await get('fields.json', undefined, { again: true })));
  }
  get(id: string): Field | undefined {
    if (!Object.hasOwn(this.file.fields, id)) return undefined;
    const one = this.#all.get(id) ?? new Field(id, this);
    this.#all.set(id, one);
    return one;
  }
  open(part: Part, stop?: AbortSignal): Promise<Uint8Array> {
    return open(this.#get, part, stop);
  }
  /**
   * Does something, and does it again with a new directory if a file is gone because there is one. What comes out always
   * follows from the directory that is here when it comes out.
   */
  async fresh<T>(work: () => Promise<T>): Promise<T> {
    for (let tries = 4; ; tries--) {
      const was = this.file;
      try {
        const done = await work();
        if (this.file === was) return done;
        if (!tries) throw new Error('The fields change faster than they can be read');
      } catch (e) {
        if (!(e instanceof Gone) || !tries) throw e;
        const now = this.file === was ? await Fields.#read(this.#get) : was;
        // somebody else can have found out first
        if (this.file !== was) continue;
        if (JSON.stringify(now) === JSON.stringify(was)) throw e;
        if (now.format !== FIELDS) throw new Outdated('There are newer fields, which this cannot read.');
        this.file = now;
        this.renewed();
      }
    }
  }
}
