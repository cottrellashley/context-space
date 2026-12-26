import type { Supply } from '../asset/types.ts';
import type { Ago } from '../time/ago.ts';
import { Errand, fetchJson, Refused } from './errand.ts';

export * from './arrival.ts';
export * from './errand.ts';

type Need = { readonly ago: Ago; readonly px: number };

/** When something has come, everything on a screen has been drawn again within this many milliseconds. */
const LOOKED = 1000;

/** Fetch a file and make of it what is needed. One that is not what it should be would be the same another time. */
async function readFrom<T>(url: string, read: (raw: unknown) => T): Promise<T> {
  const raw = await fetchJson(url);
  try {
    return read(raw);
  } catch (error) {
    throw new Refused(`${url} is not what it should be. ${error}`, { cause: error });
  }
}

/**
 * One file, fetched the first time a drawing asks for it. `from` puts that off until the asset is this tall, for what
 * is only seen close to.
 */
export function file<T>(url: string, read: (raw: unknown) => T, options: { readonly from?: number } = {}): Supply<T> {
  const errand = new Errand(url, () => readFrom(url, read));
  return { get: ({ px }) => (px >= (options.from ?? 0) ? errand.get() : errand.value) };
}

/** What a book of files holds: which file has a moment, and the moments it reaches from and to. */
export interface Page {
  readonly from: Ago;
  readonly to: Ago;
  readonly url: string;
}

/**
 * Many files, one for each stretch of time. The one for the moment is fetched, and so is the next one along, so that
 * it is there when the reader gets to it. `pages` may itself have to be fetched first. `keep` is how many are held on to
 * after nothing on any screen needs them any more.
 */
export function book<T>(
  pages: Supply<readonly Page[]>,
  read: (raw: unknown) => T,
  options: { readonly from?: number; readonly keep?: number } = {},
): Supply<T> {
  const { from = 0, keep = 6 } = options;
  const held = new Map<string, { readonly errand: Errand<T>; used: number }>();
  let turn = 0;
  let before: Ago | undefined;
  let isOlder = false;

  /** Let go of the oldest that nobody has looked at since a turn, until there are no more than are to be kept. */
  const tidy = (since: number): void => {
    const spare = [...held].filter(([, { errand, used }]) => errand.value !== undefined && used <= since);
    spare.sort(([, a], [, b]) => a.used - b.used);
    for (const [url] of spare.slice(0, Math.max(0, held.size - keep))) held.delete(url);
  };
  const ask = (url: string): T | undefined => {
    let page = held.get(url);
    if (!page) {
      const errand = new Errand(url, async () => {
        const value = await readFrom(url, read);
        // all that is on a screen looks again now, and what it does not look at then it does not need
        setTimeout(tidy, LOOKED, turn);
        return value;
      });
      page = { errand, used: 0 };
      held.set(url, page);
    }
    page.used = ++turn;
    return page.errand.get();
  };
  return {
    get(need: Need) {
      if (need.px < from) return undefined;
      const all = pages.get(need);
      const page = all?.find((p) => need.ago <= p.from && need.ago >= p.to);
      if (!all || !page) return undefined;
      // while time stands still the reader is thought to go on the way they went
      if (before !== undefined && need.ago !== before) isOlder = need.ago > before;
      before = need.ago;
      const value = ask(page.url);
      const next = all.find((p) => (isOlder ? p.to === page.from : p.from === page.to) && p !== page);
      if (next) ask(next.url);
      return value;
    },
  };
}

/** What is there already, in the shape of what has to be fetched. */
export const ready = <T>(value: T): Supply<T> => ({ get: () => value });
