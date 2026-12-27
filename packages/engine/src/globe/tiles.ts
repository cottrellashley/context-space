import { type MapSource, type Numbers, SIDE, STEPS, WIDE } from './maps.ts';
import type { Patch } from './patch.ts';
import type { Range } from './seen.ts';

/** Where on the chip the numbers of a cell are. A cell may be shown from the tile of a coarser one that holds it. */
export interface Look {
  /** The layer of the texture. Those of the other bands come after it. */
  readonly layer: number;
  /** Where in the layer the cell begins: a whole number of numbers, and the part of a step that is left. */
  readonly whole: readonly [number, number];
  readonly part: readonly [number, number];
  /** How many steps of the tile the cell is wide. */
  readonly scale: number;
  readonly middle: readonly number[];
  readonly step: number;
  /** How far it has taken the place of what was there before it came, from 0 to 1. */
  readonly fresh: number;
}

/** A tile that is on the chip. */
interface Held {
  readonly patch: Patch;
  readonly source: Source;
  readonly slot: number;
  readonly numbers: Pick<Numbers, 'middle' | 'step'>;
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

/** So many tiles come over the line at the same time. */
const LINES = 8;
/** What nobody has asked for in so many pictures is not fetched any more. */
const PATIENCE = 30;
/** How long it takes until a tile that has come is shown in full, in seconds. */
const TAKES = 0.35;
/** So many cells are remembered. */
const MANY = 16_384;

/**
 * The tiles of one kind of map that are on the chip. Whoever draws asks for the tile of a cell, and gets the best one that
 * is there. What is missing is fetched, the coarse ones first, and shown as soon as it comes.
 */
export class Tiles {
  /** Called when a tile has come. Until then the picture can stay as it is. */
  came: () => void = () => undefined;
  /** Counts up whenever the texture is another one. */
  version = 0;
  readonly #device: GPUDevice;
  readonly #bands: number;
  /** How many tiles there may be at most. */
  readonly #most: number;
  readonly #clock: () => number;
  readonly #sources = new Map<string, Source>();
  readonly #free: number[] = [];
  #texture: GPUTexture;
  #room = 0;
  #picture = 0;
  #now = 0;
  #wanted: { readonly patch: Patch; readonly source: Source }[] = [];
  #fading = false;

  constructor(device: GPUDevice, bands: number, most = 1024, clock = () => performance.now() / 1000) {
    this.#device = device;
    this.#bands = bands;
    this.#most = most;
    this.#clock = clock;
    this.#texture = this.#grow(SIDE * SIDE);
  }

  get texture(): GPUTexture {
    return this.#texture;
  }
  get bytes(): number {
    return WIDE * WIDE * 2 * this.#room * this.#bands;
  }
  /** How many tiles are missing or have only just come. While there are any, the next picture will be another one. */
  get coming(): number {
    return this.#wanted.length + (this.#fading ? 1 : 0);
  }

  /** Makes room for so many tiles, and keeps those that are there. */
  #grow(room: number): GPUTexture {
    const layers = Math.ceil(room / (SIDE * SIDE)) * this.#bands;
    const size = [WIDE * SIDE, WIDE * SIDE] as const;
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
   * The best tile that is there for a cell. `drawn` is the cell that is drawn with it: the same one or a smaller one inside.
   * `sure` says whether there will ever be a better one.
   */
  look(
    map: MapSource,
    cell: Patch,
    drawn: Patch,
  ): { readonly look: Look | undefined; readonly sure: boolean } {
    const source = this.#of(map);
    const known = source.known.get(cell);
    let sure = false;
    if (known?.state === 'coming') known.used = this.#picture;
    else if (known?.state === 'failed') sure = known.until > this.#now;
    else if (known) sure = known.tile === undefined || source.held.has(known.tile);
    if (!sure) this.#wanted.push({ patch: cell, source });
    for (let p: Patch | undefined = cell; p; p = p.over) {
      const held = source.held.get(p);
      if (!held) continue;
      held.used = this.#picture;
      const fresh = Math.min(1, (this.#now - held.since) / TAKES);
      if (fresh < 1) this.#fading = true;
      const n = 2 ** (drawn.cell.level - p.cell.level);
      const [x, y] = [
        ((drawn.cell.x - p.cell.x * n) / n) * STEPS,
        ((drawn.cell.y - p.cell.y * n) / n) * STEPS,
      ];
      const [i, j] = [Math.floor(x), Math.floor(y)];
      const { slot, numbers } = held;
      return {
        look: {
          layer: Math.floor(slot / (SIDE * SIDE)) * this.#bands,
          whole: [(slot % SIDE) * WIDE + 1 + i, (Math.floor(slot / SIDE) % SIDE) * WIDE + 1 + j],
          ...{ part: [x - i, y - j], scale: STEPS / n, ...numbers, fresh },
        },
        sure,
      };
    }
    return { look: undefined, sure };
  }

  /** The least and the most that a map says in a cell, as far as it is known for just this cell. */
  range(map: MapSource, cell: Patch): Range | undefined {
    return this.#of(map).ranges.get(cell);
  }

  /** Called when all has been asked for. It starts to fetch what is missing, and lets go of what nobody wants any more. */
  fetch(): void {
    let lines = 0;
    for (const { known } of this.#sources.values()) {
      for (const [patch, k] of known) {
        if (k.state !== 'coming') continue;
        if (this.#picture - k.used > PATIENCE) {
          k.stop.abort();
          known.delete(patch);
        } else lines++;
      }
      // what is forgotten is only looked up again when somebody asks
      if (known.size > MANY)
        for (const [patch, k] of [...known].slice(0, MANY / 2)) if (k.state !== 'coming') known.delete(patch);
    }
    if (lines >= LINES || !this.#wanted.length) return;
    this.#wanted.sort((a, b) => a.patch.cell.level - b.patch.cell.level);
    for (const { patch, source } of this.#wanted) {
      if (source.known.get(patch)?.state === 'coming') continue;
      if (lines++ >= LINES) break;
      void this.#get(source, patch);
    }
  }

  async #get(source: Source, patch: Patch): Promise<void> {
    const stop = new AbortController();
    const coming: Known = { state: 'coming', stop, used: this.#picture };
    source.known.set(patch, coming);
    const { map, held, known } = source;
    try {
      const tile = await map.find(patch.cell, stop.signal);
      let own: Patch | undefined;
      if (tile) for (own = patch; own && own.cell.level > tile.cell.level; ) own = own.over;
      if (tile && own) {
        source.ranges.set(own, tile.range);
        if (!held.has(own)) {
          const numbers = await tile.load(stop.signal);
          // four cells may have waited for the same coarser tile
          if (!held.has(own)) this.#put(source, own, numbers);
        }
      }
      if (known.get(patch) === coming) known.set(patch, { state: 'known', tile: own });
    } catch (error) {
      if (stop.signal.aborted) return;
      console.warn(`The tile ${patch.name} of ${map.id} did not come. ${(error as Error).message}`);
      known.set(patch, { state: 'failed', until: this.#clock() + 10 });
    }
    this.came();
  }

  #put(source: Source, patch: Patch, { layers, middle, step }: Numbers): void {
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
    const x = (slot % SIDE) * WIDE;
    const y = (Math.floor(slot / SIDE) % SIDE) * WIDE;
    const layer = Math.floor(slot / (SIDE * SIDE)) * this.#bands;
    for (const [b, numbers] of layers.entries())
      this.#device.queue.writeTexture(
        { texture: this.#texture, origin: [x, y, layer + b] },
        numbers as Int16Array<ArrayBuffer>,
        { bytesPerRow: WIDE * 2 },
        [WIDE, WIDE],
      );
    const held = {
      patch,
      source,
      slot,
      numbers: { middle, step },
      since: this.#clock(),
      used: this.#picture,
    };
    source.held.set(patch, held);
  }

  #oldest(): Held | undefined {
    let last: Held | undefined;
    for (const { held } of this.#sources.values())
      for (const h of held.values()) if (!last || h.used < last.used) last = h;
    return last;
  }

  destroy(): void {
    for (const { known } of this.#sources.values())
      for (const k of known.values()) if (k.state === 'coming') k.stop.abort();
    this.#texture.destroy();
  }
}
