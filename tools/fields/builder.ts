import { gzipSync } from 'node:zlib';
import { type Cell, cellName, childrenOf } from '@hkp/contract';
import { above, endOf, type FieldLine, type Grid, HOLE, writeGrid } from '@hkp/data';
import { Before, put } from './disk.ts';
import type { Sheets } from './net.ts';
import type { Net } from './recipe.ts';
import { apart, gridOf, type Rules, stepOf, touches, truthOf, type Under } from './tiles.ts';

/** Cells of this level are built apart from each other. There are 96 of them. */
export const JOBS = 2;
const packed = (grid: Grid): Uint8Array => gzipSync(writeGrid(grid), { level: 6 });
/** Tiles that lie in the same cell so many levels up share a file: 16 of them, which is 1 or 2 MB. */
const SHARE = 2;

export interface Job {
  readonly out: string;
  /** The name of the layer, and its number. */
  readonly id: string;
  readonly layer: number;
  readonly finest: number;
  readonly rules: Rules;
  readonly net: Net;
  readonly file: string;
  readonly cache: string;
  /** The tiles that are there already. */
  readonly lines: readonly FieldLine[];
}

type Known = Omit<FieldLine, 'part' | 'room'>;
/** A tile that is packed and waits for the others of its file. */
interface Packed {
  readonly line: Known;
  readonly bytes: Uint8Array;
}

/** What a cell came to, with all that lies in it. */
export interface Done {
  readonly line: Known;
  readonly grid: Grid;
  /** How far the tile is at most from the finest tiles in it. */
  readonly loss: number;
  /** Whether it was there before. */
  readonly old: boolean;
  /** Lines of the tiles that lie in it and are written. */
  readonly under: readonly FieldLine[];
  /** Tiles that lie in it, and wait to be written with those of cells beside it. */
  readonly waiting: readonly Packed[];
}

/**
 * Builds tiles from the finest up to the coarsest. That way each one can be held against all that lies in it, so what is
 * written down as its error is true. A finer tile that says no more than the coarser one is left out.
 */
export class Builder {
  readonly #job: Job;
  readonly #sheets: Sheets;
  readonly #before: Before;
  readonly #under: Under | undefined;
  /** Differences up to this say nothing: the source is not sure of them, or the tiles do not keep them. */
  readonly #enough: number;

  constructor(job: Job, sheets: Sheets) {
    this.#job = job;
    this.#sheets = sheets;
    this.#before = new Before(job.out, job.lines);
    const base = job.lines.filter((l) => l.layer < job.layer);
    if (job.layer) {
      const finest = base.reduce((n, l) => Math.max(n, l.cell.level), 0);
      this.#under = new Before(job.out, base).under(finest, job.rules.nearest);
    }
    this.#enough = Math.max(job.rules.off, stepOf(job.finest, job.rules));
  }

  /** Builds a cell and all that lies in it. Gives nothing if the source does not reach it. */
  make(cell: Cell, ready?: ReadonlyMap<string, Done>): Done | undefined {
    const name = cellName(cell);
    if (ready?.has(name)) return ready.get(name);
    const { finest, rules, layer } = this.#job;
    const [sheets, before] = [this.#sheets, this.#before.line(cell)];
    if (!touches(cell, sheets)) return undefined;
    const drawn = before
      ? { grid: this.#before.grid(before), whole: false }
      : gridOf(cell, sheets, rules, this.#under, this.#before);
    const { grid } = drawn;
    let [error, least, most, loss] = [0, Infinity, -Infinity, 0];
    const under: FieldLine[] = [];
    const waiting: Packed[] = [];
    const parts = cell.level < finest ? childrenOf(cell).map((c) => this.make(c, ready)) : [];
    if (cell.level === finest || (!before && parts.some((p) => !p))) {
      ({ error, least, most } = truthOf(drawn, sheets, rules, this.#under));
    }
    for (const p of parts) {
      if (!p) continue;
      const [far, lost] = apart(grid, p.grid, rules.nearest);
      [least, most] = [Math.min(least, p.line.least), Math.max(most, p.line.most)];
      error = Math.max(error, far + p.line.error);
      loss = Math.max(loss, lost + p.loss);
      under.push(...p.under);
      waiting.push(...p.waiting);
      const says = p.under.length || p.waiting.length || lost + p.loss > this.#enough;
      if (p.old) under.push({ ...this.#before.line(p.line.cell)!, ...p.line });
      if (!p.old && says) waiting.push({ line: p.line, bytes: packed(p.grid) });
    }
    // what lies outside the finer map is still only as good as what lies under it
    const base = this.#under && !drawn.whole ? this.#before.best(cell) : undefined;
    if (base && !before) error = Math.max(error, base.error + grid.step);
    let line: Known = { cell, error, least, most, layer };
    if (before) {
      // the numbers of its own source do not change. Those of another can be further off than was known
      line =
        before.layer === layer
          ? before
          : {
              ...{ cell, layer: before.layer, error: Math.max(before.error, error) },
              ...{ least: Math.min(before.least, least), most: Math.max(before.most, most) },
            };
    } else {
      for (const list of grid.bands) {
        for (const v of list) {
          if (v === HOLE) continue;
          [least, most] = [Math.min(least, v * grid.step), Math.max(most, v * grid.step)];
        }
      }
      // errors of levels are added up, but two numbers that both lie between the least and the most are no further apart
      if (!base && most >= least) error = Math.min(error, most - least);
      line = { ...line, error, least, most };
    }
    const mine = waiting.filter((w) => w.line.cell.level === cell.level + SHARE);
    if (mine.length) under.push(...this.#write(mine, cell));
    const rest = waiting.filter((w) => w.line.cell.level !== cell.level + SHARE);
    return { line, grid, loss, old: !!before, under, waiting: rest };
  }

  /** Writes tiles into a file of their own. Its name says where they lie, so a change elsewhere does not touch it. */
  #write(tiles: readonly Packed[], cell?: Cell): readonly FieldLine[] {
    const level = tiles[0]!.line.cell.level;
    const bytes = new Uint8Array(tiles.reduce((n, t) => n + t.bytes.length, 0));
    const spots = tiles.map((_, i) => tiles.slice(0, i).reduce((n, o) => n + o.bytes.length, 0));
    tiles.forEach((t, i) => void bytes.set(t.bytes, spots[i]!));
    const where = cell ? `-${[cell.face, cell.x, cell.y].join('-')}` : '';
    const file = put(this.#job.out, `${this.#job.id}/${level}${where}`, bytes, 'tiles');
    return tiles.map(({ line, bytes: own }, i): FieldLine => {
      const [check, room] = endOf(own);
      return { ...line, part: [file, spots[i]!, own.length, check], room };
    });
  }

  /** Builds the whole globe, from parts that were built elsewhere if there are any. */
  all(ready: ReadonlyMap<string, Done>): FieldLine[] {
    const out = new Map(this.#job.lines.map((l) => [cellName(l.cell), l]));
    const add = (lines: readonly FieldLine[]): void => {
      for (const l of lines) out.set(cellName(l.cell), l);
    };
    const faces = [0, 1, 2, 3, 4, 5].flatMap(
      (face) => this.make({ face, level: 0, x: 0, y: 0 }, ready) ?? [],
    );
    for (const f of faces) {
      add(f.under);
      if (f.old) add([{ ...this.#before.line(f.line.cell)!, ...f.line }]);
      // the second level has no cell two levels up, so it goes by faces
      if (f.waiting.length) add(this.#write(f.waiting, above(f.line.cell, 0)));
    }
    const first = faces.filter((f) => !f.old);
    if (first.length) {
      const tiles = first.map((f) => ({ line: f.line, bytes: packed(f.grid) }));
      add(this.#write(tiles));
    }
    return [...out.values()];
  }
}
