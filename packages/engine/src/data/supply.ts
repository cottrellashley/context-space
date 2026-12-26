import type { Supply } from '../asset/types.ts';
import type { Ago } from '../time/ago.ts';

type Need = { readonly ago: Ago; readonly px: number };

const listeners = new Set<() => void>();

/** Be told when something that was asked for has arrived, so that what waited for it can be drawn again. */
export function onArrival(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const arrived = (): void => {
  for (const listener of [...listeners]) listener();
};

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** Ask up to three times, because a phone on a train loses a request now and then. */
export async function patiently<T>(ask: () => Promise<T>, pause = 400): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await ask();
    } catch (error) {
      if (i === 2) throw error;
      await wait(pause * (i + 1));
    }
  }
}

/** Fetch a file of JSON. In tests, where there is no server, a file: address is read from the disk. */
export async function fetchJson(url: string): Promise<unknown> {
  if (url.startsWith('file:')) {
    const { readFile } = await import(/* @vite-ignore */ 'node:fs/promises');
    return JSON.parse(await readFile(new URL(url), 'utf8'));
  }
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${url} answered ${answer.status}`);
  return answer.json();
}

/**
 * One file, fetched the first time a drawing asks for it. `from` puts that off until the asset is this tall, for what
 * is only seen close to.
 */
export function file<T>(url: string, read: (raw: unknown) => T, options: { readonly from?: number } = {}): Supply<T> {
  let value: T | undefined;
  let asked = false;
  const ask = (): void => {
    asked = true;
    patiently(() => fetchJson(url)).then(
      (raw) => {
        value = read(raw);
        arrived();
      },
      (error) => console.error(`Could not load ${url}.`, error),
    );
  };
  return {
    get(need) {
      if (value === undefined && !asked && need.px >= (options.from ?? 0)) ask();
      return value;
    },
  };
}

/** What a book of files holds: which file has a moment, and the moments it reaches from and to. */
export interface Page {
  readonly from: Ago;
  readonly to: Ago;
  readonly url: string;
}

/**
 * Many files, one for each stretch of time. The one for the moment is fetched, and so is the next one along, so that
 * it is there when the reader gets to it. `pages` may itself have to be fetched first.
 */
export function book<T>(
  pages: Supply<readonly Page[]>,
  read: (raw: unknown) => T,
  options: { readonly from?: number; readonly keep?: number } = {},
): Supply<T> {
  const held = new Map<string, { value?: T; used: number }>();
  let turn = 0;
  let before: Ago | undefined;
  const ask = (page: Page): T | undefined => {
    let entry = held.get(page.url);
    if (!entry) {
      entry = { used: ++turn };
      held.set(page.url, entry);
      const mine = entry;
      patiently(() => fetchJson(page.url)).then(
        (raw) => {
          mine.value = read(raw);
          arrived();
        },
        (error) => console.error(`Could not load ${page.url}.`, error),
      );
      const spare = [...held].sort((a, b) => a[1].used - b[1].used);
      for (const [url] of spare.slice(0, Math.max(0, held.size - (options.keep ?? 6)))) held.delete(url);
    }
    entry.used = ++turn;
    return entry.value;
  };
  return {
    get(need: Need) {
      if (need.px < (options.from ?? 0)) return undefined;
      const all = pages.get(need);
      if (!all) return undefined;
      const i = all.findIndex((p) => need.ago <= p.from && need.ago >= p.to);
      const page = all[i];
      if (!page) return undefined;
      const older = before !== undefined && need.ago > before;
      before = need.ago;
      const value = ask(page);
      const next = all.find((p) => (older ? p.to === page.from : p.from === page.to) && p !== page);
      if (next) ask(next);
      return value;
    },
  };
}

/** What is there already, in the shape of what has to be fetched. */
export const ready = <T>(value: T): Supply<T> => ({ get: () => value });
