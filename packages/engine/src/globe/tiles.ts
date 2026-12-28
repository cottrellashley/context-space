import { type MapNumbers, type MapSource, TILE_WIDE } from '@hkp/contract';
import type { Patch } from './patch.ts';
import type { Range } from './seen.ts';

/** The tiles lie side by side in the layers of one texture, so many each way. */
export const SIDE = 4;

/** A tile that is on the chip. */
export interface Held extends Pick<MapNumbers, 'middle' | 'step'> {
  readonly patch: Patch;
  readonly source: Source;
  /** Its place among all of them: see `placeOf`. */
  readonly slot: number;
  /** When it came, in seconds. */
  readonly since: number;
  used: number;
}

/** What is known of a cell that somebody asked for. */
type Known =
  /** On its way. */
  | { readonly state: 'coming'; readonly stop: AbortController; used: number }
  /** Shown from this tile, or from none. */
  | { readonly state: 'known'; readonly tile: Patch | undefined }
  /** It did not come, and is asked for again after a while. */
  | { readonly state: 'failed'; readonly until: number };

/** All that is known of one map. */
interface Source {
  readonly map: MapSource;
  readonly held: Map<Patch, Held>;
  readonly known: Map<Patch, Known>;
  readonly ranges: Map<Patch, Range>;
}
interface Wanted {
  readonly patch: Patch;
  readonly source: Source;
}

/** So many tiles come over the line at the same time. */
const LINES = 8;
/** What nobody has asked for in so many pictures is not fetched any more. */
const PATIENCE = 30;
/** How long it takes until a tile that has come is shown in full, in seconds. */
const TAKES = 0.35;
/** So many cells are remembered of each map. */
const MANY = 16_384;

/**
 * The tiles on the chip of all maps that have as many bands. Whoever draws asks for the tile of a cell, and gets the best
 * one that is there. What is missing is fetched, the coarse ones first, and shown as soon as it comes.
 */
export class Tiles {
  /** Called when a tile has come. Until then the picture can stay as it is. */
  came: () => void = () => undefined;
  /** Counts up whenever the texture is another one. */
  version = 0;
  /** How many times something was asked for that is not there yet, since it was last set to 0. */
  missed = 0;
  readonly #device: GPUDevice;
  readonly bands: number;
  /** How many tiles there may be at most. */
  readonly #most: number;
  readonly #clock: () => number;
  readonly #sources = new Map<string, Source>();
  readonly #free: number[] = [];
  #texture: GPUTexture;
  #room = 0;
  #picture = 0;
  #now = 0;
  #wanted: Wanted[] = [];
  /** What is fetched next. */
  #queue: Wanted[] = [];
  #lines = 0;
  #fading = false;

  constructor(device: GPUDevice, bands: number, most = 1024, clock = () => performance.now() / 1000) {
    this.#device = device;
    this.bands = bands;
    this.#most = most;
    this.#clock = clock;
    this.#texture = this.#grow(SIDE * SIDE);
  }

  get texture(): GPUTexture {
    return this.#texture;
  }
  get bytes(): number {
    return TILE_WIDE * TILE_WIDE * 2 * this.#room * this.bands;
  }
  /** Whether the next picture will be another one, because something is on its way or has only just come. */
  get coming(): boolean {
    return this.#wanted.length > 0 || this.#lines > 0 || this.#fading;
  }

  /** Makes room for so many tiles, and keeps those that are there. */
  #grow(room: number): GPUTexture {
    const layers = Math.ceil(room / (SIDE * SIDE)) * this.bands;
    const size = [TILE_WIDE * SIDE, TILE_WIDE * SIDE] as const;
    const { TEXTURE_BINDING, COPY_DST, COPY_SRC } = GPUTextureUsage;
    const texture = this.#device.createTexture({
      ...{ size: [...size, layers], format: 'r16sint', usage: TEXTURE_BINDING | COPY_DST | COPY_SRC },
    });
    if (this.#room) {
      const encoder = this.#device.createCommandEncoder();
      const old = this.#texture;
      encoder.copyTextureToTexture({ texture: old }, { texture }, [...size, old.depthOrArrayLayers]);
      this.#device.queue.submit([encoder.finish()]);
      old.destroy();
    }
    for (let slot = room - 1; slot >= this.#room; slot--) this.#free.push(slot);
    this.#room = room;
    this.version++;
    return texture;
  }

  /** Called for each picture, before anything is asked for. */
  begin(): void {
    this.#picture++;
    this.#now = this.#clock();
    this.#wanted = [];
    this.#fading = false;
  }

  #of(map: MapSource): Source {
    let source = this.#sources.get(map.id);
    if (!source) {
      source = { map, held: new Map(), known: new Map(), ranges: new Map() };
      this.#sources.set(map.id, source);
    }
    return source;
  }

  /**
   * What is known of a cell. When the best tile for the cell that holds it is a coarser one, then nobody has measured
   * anything finer there, and that same tile is the best for all that lies in it.
   */
  #known(source: Source, patch: Patch): Known | undefined {
    const own = source.known.get(patch);
    const { over } = patch;
    if (own || !over) return own;
    const above = this.#known(source, over);
    if (above?.state !== 'known' || above.tile === over) return undefined;
    source.known.set(patch, above);
    return above;
  }

  /** The best tile that is there for a cell: its own, or that of a cell that holds it. */
  best(map: MapSource, patch: Patch): Held | undefined {
    const source = this.#of(map);
    const known = this.#known(source, patch);
    if (known?.state === 'known') {
      if (!known.tile) return undefined;
      const held = source.held.get(known.tile);
      if (held) {
        held.used = this.#picture;
        return held;
      }
    }
    this.missed++;
    if (known?.state === 'coming') known.used = this.#picture;
    else if (known?.state !== 'failed' || known.until <= this.#now) this.#wanted.push({ patch, source });
    for (let p = patch.over; p; p = p.over) {
      const held = source.held.get(p);
      if (!held) continue;
      held.used = this.#picture;
      return held;
    }
    return undefined;
  }

  /** How far a tile has taken the place of what was there before it came, from 0 to 1. */
  fresh({ since }: Held): number {
    const fresh = (this.#now - since) / TAKES;
    if (fresh >= 1) return 1;
    this.#fading = true;
    return Math.max(0, fresh);
  }

  /** The least and the most that a map says in a cell, as far as it is known for just this cell. */
  range(map: MapSource, patch: Patch): Range | undefined {
    return this.#of(map).ranges.get(patch);
  }

  /** Called when all has been asked for. It starts to fetch what is missing, and lets go of what nobody wants any more. */
  fetch(): void {
    for (const { known } of this.#sources.values()) {
      if (this.#lines)
        for (const [patch, k] of known) {
          if (k.state !== 'coming' || this.#picture - k.used <= PATIENCE) continue;
          known.delete(patch);
          k.stop.abort();
        }
      // what is forgotten is only looked up again when somebody asks
      if (known.size > MANY)
        for (const [patch, k] of [...known].slice(0, MANY / 2)) if (k.state !== 'coming') known.delete(patch);
    }
    // the first that was asked for lies in the middle of the picture, and the coarse ones stand in for all others
    this.#queue = this.#wanted.toSorted((a, b) => b.patch.cell.level - a.patch.cell.level).reverse();
    this.#next();
  }

  #next(): void {
    while (this.#lines < LINES && this.#queue.length) {
      const { source, patch } = this.#queue.pop()!;
      const known = this.#known(source, patch);
      if (known?.state === 'coming') continue;
      if (known?.state === 'known' && (!known.tile || source.held.has(known.tile))) continue;
      this.#lines++;
      void this.#get(source, patch).finally(() => {
        this.#lines--;
        this.#next();
        this.came();
      });
    }
  }

  async #get({ map, held, known, ranges }: Source, patch: Patch): Promise<void> {
    const stop = new AbortController();
    const coming: Known = { state: 'coming', stop, used: this.#picture };
    known.set(patch, coming);
    try {
      const tile = await map.find(patch.cell, stop.signal);
      let own: Patch | undefined;
      if (tile) for (own = patch; own && own.cell.level > tile.cell.level; ) own = own.over;
      if (tile && own) {
        ranges.set(own, tile.range);
        if (!held.has(own)) {
          const numbers = await tile.load(stop.signal);
          // four cells may have waited for the same coarser tile
          if (!stop.signal.aborted && !held.has(own)) this.#put(this.#of(map), own, numbers);
        }
      }
      if (known.get(patch) === coming) known.set(patch, { state: 'known', tile: own });
    } catch (error) {
      if (stop.signal.aborted) return;
      console.warn(`The tile ${patch.name} of ${map.id} did not come. ${(error as Error).message}`);
      known.set(patch, { state: 'failed', until: this.#clock() + 10 });
    }
  }

  #put(source: Source, patch: Patch, { layers, middle, step }: MapNumbers): void {
    let slot = this.#free.pop();
    if (slot === undefined) {
      const last = this.#oldest();
      // a tile that somebody looks at now only makes way when there can be no more of them
      if (this.#room < this.#most && (!last || last.used >= this.#picture - 1)) {
        this.#texture = this.#grow(Math.min(this.#room * 2, this.#most));
        slot = this.#free.pop()!;
      } else {
        last!.source.held.delete(last!.patch);
        slot = last!.slot;
      }
    }
    const held: Held = { patch, source, slot, middle, step, since: this.#clock(), used: this.#picture };
    const { x, y, layer } = placeOf(held, this.bands);
    for (const [b, numbers] of layers.entries())
      this.#device.queue.writeTexture(
        { texture: this.#texture, origin: [x, y, layer + b] },
        numbers as Int16Array<ArrayBuffer>,
        { bytesPerRow: TILE_WIDE * 2 },
        [TILE_WIDE, TILE_WIDE],
      );
    source.held.set(patch, held);
  }

  #oldest(): Held | undefined {
    let last: Held | undefined;
    for (const { held } of this.#sources.values())
      for (const h of held.values()) if (!last || h.used < last.used) last = h;
    return last;
  }

  destroy(): void {
    this.#queue = [];
    for (const { known } of this.#sources.values())
      for (const k of known.values()) if (k.state === 'coming') k.stop.abort();
    this.#texture.destroy();
  }
}

/** Where on the texture a tile lies: its first number, and its first layer. */
export const placeOf = (
  { slot }: Pick<Held, 'slot'>,
  bands: number,
): { readonly x: number; readonly y: number; readonly layer: number } => ({
  x: (slot % SIDE) * TILE_WIDE,
  y: (Math.floor(slot / SIDE) % SIDE) * TILE_WIDE,
  layer: Math.floor(slot / (SIDE * SIDE)) * bands,
});
