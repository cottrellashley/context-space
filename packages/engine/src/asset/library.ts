import { arrived, patiently } from '../data/supply.ts';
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
  readonly #loaded = new Map<string, AnyAsset>();
  readonly #loading = new Map<string, Promise<AnyAsset>>();

  constructor(entries: Iterable<Entry>) {
    for (const e of entries) {
      if (this.#entries.has(e.facts.id)) throw new Error(`Two assets are called ${e.facts.id}.`);
      this.#entries.set(e.facts.id, e);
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
    const found = this.#loaded.get(id);
    if (!found && !this.#loading.has(id)) this.load(id).catch(() => {});
    return found;
  }

  load(id: string): Promise<AnyAsset> {
    const found = this.#loading.get(id);
    if (found) return found;
    const given = this.#entries.get(id);
    if (!given) return Promise.reject(new Error(`There is no asset called ${id}.`));
    const promise = patiently(() => given.load()).then((asset) => {
      if (asset.facts !== given.facts) throw new Error(`The asset loaded for ${id} has facts of its own.`);
      this.#loaded.set(id, asset);
      arrived();
      return asset;
    });
    promise.catch((error) => console.error(`Could not load the asset ${id}.`, error));
    this.#loading.set(id, promise);
    return promise;
  }
}
