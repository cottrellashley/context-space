import type { Maps } from '@hkp/contract';
import { type Patch, topsOf } from './patch.ts';
import { Tiles } from './tiles.ts';

/** All measured maps that a painter draws from, and what of them is on the chip. */
export class Atlas {
  readonly maps: Maps;
  /** Called when a tile has come. Until then the picture can stay as it is. */
  came: () => void = () => undefined;
  readonly #device: GPUDevice;
  /** Maps with as many bands share their tiles. */
  readonly #tiles = new Map<number, Tiles>();
  readonly #tops = new Map<string, readonly Patch[]>();

  constructor(device: GPUDevice, maps: Maps) {
    this.#device = device;
    this.maps = maps;
  }

  tiles(bands: number): Tiles {
    let tiles = this.#tiles.get(bands);
    if (!tiles) {
      tiles = new Tiles(this.#device, bands);
      tiles.came = () => this.came();
      this.#tiles.set(bands, tiles);
    }
    return tiles;
  }

  /** The six cells of a globe that hold all others. */
  tops(radii: readonly [number, number]): readonly Patch[] {
    const name = radii.join(' ');
    let tops = this.#tops.get(name);
    if (!tops) {
      tops = topsOf(radii);
      this.#tops.set(name, tops);
    }
    return tops;
  }

  /** Called for each picture, before and after everything is asked for. */
  begin(): void {
    for (const t of this.#tiles.values()) t.begin();
  }
  fetch(): void {
    for (const t of this.#tiles.values()) t.fetch();
  }

  /** Whether the next picture will be another one, because something is on its way or has only just come. */
  get coming(): boolean {
    return [...this.#tiles.values()].some((t) => t.coming);
  }
  get bytes(): number {
    return [...this.#tiles.values()].reduce((sum, t) => sum + t.bytes, 0);
  }

  destroy(): void {
    for (const t of this.#tiles.values()) t.destroy();
  }
}
