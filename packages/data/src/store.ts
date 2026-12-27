import type { Column, Event, Globe, Store, Tile, Wanted } from '@hkp/contract';
import type { Block, Gathered, Loaded, Want } from './block.ts';
import { type Look, lookAt } from './block.ts';
import type { Kept, SetAbout, Sort } from './files.ts';
import { thingsIn } from './hidden.ts';
import { outward } from './round.ts';

/** What it costs to have a tile, so that the engine can choose well when there is not time for all of them. */
export interface Cost {
  /** How many bytes have to come over the line, and how many it takes once it is unpacked. */
  readonly bytes: number;
  readonly room: number;
  /** The tiles that it cannot be used without. A tile of records needs none. */
  readonly needs: readonly string[];
  /**
   * The tile that is shown until it comes, if it takes the place of one. A tile of records adds to those with wider views and
   * takes nobody's place.
   */
  readonly until?: string;
}

/**
 * The block as the engine asks for it. The engine keeps the tiles that it was given, and lets go of them when it needs
 * the room, so nothing is kept here but the directory.
 */
export class Shelves implements Store {
  readonly #block: Block;
  readonly #frames: ReadonlyMap<string, Globe>;
  readonly #known = new Map<string, Want>();

  constructor(block: Block, frames: ReadonlyMap<string, Globe>) {
    this.#block = block;
    this.#frames = frames;
  }

  want(
    ahead: readonly { readonly event: Event; readonly pace: number; readonly in: number }[],
  ): readonly (Wanted & Cost)[] {
    const views = ahead.map(({ event, pace }) => this.#look(event, pace));
    const out: (Wanted & Cost)[] = [];
    for (const w of this.#block.want(views, { all: true })) {
      // pages of the directory are small, and what lies under them can only be wanted once they are here
      if (w.line.page) this.#block.bring(w).catch(() => undefined);
      else {
        this.#known.set(w.id, w);
        out.push({ id: w.id, worth: w.worth * PIXELS, bytes: w.line.spot[2], room: w.line.room, needs: [] });
      }
    }
    return out;
  }

  #look(event: Event, pace: number): Look {
    return lookAt(event, this.#frames.get(event.in) ?? {}, { pace });
  }

  /**
   * What there is at an event besides what is shown one by one, because it is over too soon or too small. `held` are the
   * tiles that the engine has, by their ids. There can be things in them that are not shown yet.
   */
  gathered(event: Event, pace: number, held: ReadonlyMap<string, Tile>): readonly Gathered[] {
    return this.#block.gathered(this.#look(event, pace), (id) => {
      const tile = held.get(id);
      return tile && thingsIn(tile);
    });
  }

  async fetch(id: string, stop: AbortSignal): Promise<Tile> {
    const want = this.#known.get(id);
    if (!want) throw new Error(`Nobody was told of a tile ${id}`);
    return forEngine(await this.#block.read(want, stop), this.#block.sortOf(want.line));
  }

  /** What an entry of a tile is. */
  async record(id: string, key: number): Promise<Kept & { readonly set: SetAbout }> {
    const { line } = this.#known.get(id)!;
    const [record, about] = await Promise.all([
      this.#block.record(line.pack, key),
      this.#block.aboutOf(line),
    ]);
    return { ...record, set: about };
  }
}
/** Something as wide as the view is about so many pixels wide on a screen. */
const PIXELS = 1000;

/** The names that the engine has a place of its own for. Everything else that a set brings goes under `columns`. */
const OWN = new Set(['place', 'since', 'until', 'widestOf', 'key', 'name']);

/**
 * A tile in the words of the contract. The chip reads numbers of 32 bits only, so smaller ones are made wider, and dates
 * lose their last digits. What is there at a date is better asked of `since` and `until` before that.
 */
export function forEngine({ id, head, columns }: Loaded, sort: Sort): Tile {
  // the chip counts from the middle of the tile, where its few digits go furthest
  const epoch = Math.round(((head.from ?? head.to ?? 0) + (head.to ?? head.from ?? 0)) / 2);
  const by = head.epoch - epoch;
  const more: Record<string, Column> = {};
  for (const [name, list] of Object.entries(columns)) {
    if (OWN.has(name)) continue;
    if (list instanceof Uint8Array || list instanceof Uint16Array) more[name] = Uint32Array.from(list);
    else if (list instanceof Float64Array) more[name] = Float32Array.from(list, (v) => v + by);
    else more[name] = list as Column;
  }
  return {
    ...{ id, set: sort.set, kind: sort.kind, in: head.frame, count: head.count },
    ...{
      middle: head.middle,
      radius: head.radius ?? Number.POSITIVE_INFINITY,
      closest: head.closest,
      widest: head.widest,
    },
    ...{ from: head.from ?? Number.NEGATIVE_INFINITY, to: head.to ?? Number.POSITIVE_INFINITY, epoch },
    place: columns.place,
    // rounded outwards, so that what is over in a moment is not over before it began
    since: Float32Array.from(columns.since, (v) => outward(v + by, -1)),
    until: Float32Array.from(columns.until, (v) => outward(v + by, 1)),
    ...{ widestOf: columns.widestOf, key: columns.key, columns: more },
  };
}
