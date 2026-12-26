import { Errand, Refused } from '../data/supply.ts';
import type { AnyAsset, AnyFacts } from './types.ts';

/** One line of the library: what an asset is, and where its drawing is to be had. */
export interface Entry {
  readonly facts: AnyFacts;
  load(): Promise<AnyAsset>;
}

/** An entry for an asset that is already at hand, as in a test or a figure of its own. */
export const entry = (asset: AnyAsset): Entry => ({ facts: asset.facts, load: async () => asset });

/**
 * Every asset there is, by its id. What each one is is known at once. How it looks is fetched the first time it is
 * drawn, so the library can grow without the site growing slower.
 */
export class Library {
  readonly #entries = new Map<string, Entry>();
  readonly #drawings = new Map<string, Errand<AnyAsset>>();

  constructor(entries: Iterable<Entry>) {
    for (const e of entries) {
      const { id } = e.facts;
      if (this.#entries.has(id)) throw new Error(`Two assets are called ${id}.`);
      this.#entries.set(id, e);
      const errand = new Errand(`the asset ${id}`, async () => {
        const asset = await e.load();
        if (asset.facts !== e.facts) throw new Refused(`The asset loaded for ${id} has facts of its own.`);
        return asset;
      });
      this.#drawings.set(id, errand);
    }
  }

  get ids(): readonly string[] {
    return [...this.#entries.keys()];
  }

  has(id: string): boolean {
    return this.#entries.has(id);
  }

  facts(id: string): AnyFacts {
    const found = this.#entries.get(id);
    if (!found) throw new Error(`There is no asset called ${id}.`);
    return found.facts;
  }

  /** The asset if it is at hand. If it is not it is sent for, and `onArrival` tells when it has come. */
  get(id: string): AnyAsset | undefined {
    return this.#drawings.get(id)?.get();
  }

  /** The same for whoever can wait for it. It is an error if it cannot be had now, and it can be asked for again. */
  load(id: string): Promise<AnyAsset> {
    return this.#drawings.get(id)?.load() ?? Promise.reject(new Error(`There is no asset called ${id}.`));
  }
}
