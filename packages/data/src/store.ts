import type { Column, Event, Globe, Store, Tile, Wanted } from '@hkp/contract';
import type { Block, Loaded, Want } from './block.ts';
import { lookAt } from './block.ts';
import type { Kept, SetAbout, Sort } from './files.ts';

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
  ): readonly Wanted[] {
    const views = ahead.map(({ event, pace }) => lookAt(event, this.#frames.get(event.in) ?? {}, { pace }));
    const out: Wanted[] = [];
    for (const w of this.#block.want(views, { all: true })) {
      // pages of the directory are small, and what lies under them can only be wanted once they are here
      if (w.line.page) this.#block.bring(w).catch(() => undefined);
      else {
        this.#known.set(w.id, w);
        out.push({ id: w.id, worth: w.worth * PIXELS });
      }
    }
    return out;
  }

  async fetch(id: string, stop: AbortSignal): Promise<Tile> {
    const want = this.#known.get(id);
    if (!want) throw new Error(`Nobody was told of a tile ${id}`);
    const [tile, sort] = await Promise.all([this.#block.read(want, stop), this.#block.sortOf(want.line)]);
    return forEngine(tile, sort);
  }

  /** What an entry of a tile is. */
  async record(id: string, key: number): Promise<Kept & { readonly set: SetAbout }> {
    const { line } = this.#known.get(id)!;
    const [record, { about }] = await Promise.all([
      this.#block.record(line.pack, key),
      this.#block.sortOf(line),
    ]);
    return { ...record, set: about };
  }
}
/** Something as wide as the view is about so many pixels wide on a screen. */
const PIXELS = 1000;

/** The names that the engine has a place of its own for. Everything else that a set brings goes under `columns`. */
const OWN = new Set(['place', 'since', 'until', 'widestOf', 'key', 'name']);

/** A tile in the words of the contract. The chip reads numbers of 32 bits only, so smaller ones are made wider. */
export function forEngine({ id, head, columns }: Loaded, sort: Sort): Tile {
  const more: Record<string, Column> = {};
  for (const [name, list] of Object.entries(columns)) {
    if (OWN.has(name)) continue;
    more[name] =
      list instanceof Uint8Array || list instanceof Uint16Array ? Uint32Array.from(list) : (list as Column);
  }
  return {
    ...{ id, set: sort.set, kind: sort.kind, in: head.frame, count: head.count },
    ...{
      middle: head.middle,
      radius: head.radius ?? Number.POSITIVE_INFINITY,
      closest: head.closest,
      widest: head.widest,
    },
    ...{
      from: head.from ?? Number.NEGATIVE_INFINITY,
      to: head.to ?? Number.POSITIVE_INFINITY,
      epoch: head.epoch,
    },
    ...{ place: columns.place, since: columns.since, until: columns.until },
    ...{ widestOf: columns.widestOf, key: columns.key, columns: more },
  };
}
