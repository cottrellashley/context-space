import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { type AnyAsset, book, entry, file, Library, onArrival, type Page, ready } from '../src/index.ts';
import { grain } from './fixtures.ts';

/** What the network says to one request: an answer, or a promise of one. An error is a line that is dead. */
type Says = (url: string, signal: AbortSignal | undefined) => Response | Promise<Response>;

const NEED = { ago: 0, px: 100 };
const yes = (body: unknown = { it: 1 }): Response => new Response(JSON.stringify(body));
const dead = (): never => {
  throw new TypeError('The network is not there.');
};

let asked: string[];
let says: Says;
let told: number;
let deafen: () => void;
let said: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.useFakeTimers();
  asked = [];
  told = 0;
  says = () => yes();
  vi.stubGlobal('fetch', async (url: string, how?: { signal?: AbortSignal }) => {
    asked.push(url);
    return says(url, how?.signal);
  });
  deafen = onArrival(() => told++);
  said = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  deafen();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const pass = (seconds: number): Promise<unknown> => vi.advanceTimersByTimeAsync(seconds * 1000);

/** A stage that draws again whenever it is told that something has come, and looks at some supplies each time. */
function watching(look: () => void): { end(): void } {
  look();
  return { end: onArrival(() => queueMicrotask(look)) };
}

describe('a file', () => {
  it('is fetched when it is first asked for, and once', async () => {
    const supply = file<{ it: number }>('here.json', (raw) => raw as { it: number }, { from: 50 });
    expect(supply.get({ ago: 0, px: 20 })).toBeUndefined();
    expect(asked).toEqual([]);
    for (let i = 0; i < 5; i++) supply.get(NEED);
    await pass(0);
    expect(supply.get(NEED)).toEqual({ it: 1 });
    // what is there is there, however small the thing has become
    expect(supply.get({ ago: 0, px: 20 })).toEqual({ it: 1 });
    expect([asked.length, told]).toEqual([1, 1]);
  });

  it('that could not be had is asked for again, less and less often, for as long as it is needed', async () => {
    says = dead;
    const supply = file('tunnel.json', (raw) => raw);
    const stage = watching(() => supply.get(NEED));
    await pass(20);
    const first = asked.length;
    expect(first).toBeGreaterThan(6);
    expect(first).toBeLessThan(20);
    await pass(300);
    expect(asked.length - first).toBeGreaterThan(20);
    expect(asked.length - first).toBeLessThan(40);
    // it is said once, and not each time
    expect(said).toHaveBeenCalledTimes(1);
    // nobody needs it any more
    stage.end();
    await pass(60);
    const last = asked.length;
    await pass(300);
    expect(asked.length).toBe(last);
    says = () => yes(7);
    supply.get(NEED);
    await pass(1);
    expect(supply.get(NEED)).toBe(7);
  });

  it('is asked for as soon as the device has found the network again', async () => {
    const page = new EventTarget();
    vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
    vi.stubGlobal('removeEventListener', page.removeEventListener.bind(page));
    says = dead;
    const supply = file('tunnel.json', (raw) => raw);
    const stage = watching(() => supply.get(NEED));
    await pass(120);
    says = () => yes(7);
    const before = asked.length;
    page.dispatchEvent(new Event('online'));
    await pass(0.05);
    expect(supply.get(NEED)).toBe(7);
    expect(asked.length).toBe(before + 1);
    stage.end();
  });

  it('that is not there is not asked for again and again', async () => {
    says = () => new Response('', { status: 404 });
    const supply = file('gone.json', (raw) => raw);
    const stage = watching(() => supply.get(NEED));
    await pass(600);
    expect(asked.length).toBe(1);
    expect(said).toHaveBeenCalledTimes(1);
    stage.end();
  });

  it('of which nothing is heard is given up and asked for again, and one that is only slow is not', async () => {
    // it takes the request and says nothing at all
    let given = 0;
    says = (_url, signal) => {
      if (++given > 1) return yes(7);
      return new Promise((_done, fail) => signal?.addEventListener('abort', () => fail(signal.reason)));
    };
    const silent = file('silent.json', (raw) => raw);
    const stage = watching(() => silent.get(NEED));
    await pass(30);
    expect(silent.get(NEED)).toBe(7);
    stage.end();

    // a large file on a slow line: a little of it every few seconds, for a minute
    asked = [];
    says = (_url, signal) => {
      const all = new TextEncoder().encode(JSON.stringify('é'.repeat(20)));
      let at = 0;
      const body = new ReadableStream({
        async pull(control) {
          await new Promise((done) => setTimeout(done, 6000));
          if (signal?.aborted) control.error(signal.reason);
          else if (at >= all.length) control.close();
          else control.enqueue(all.slice(at, at + 5));
          at += 5;
        },
      });
      return new Response(body);
    };
    const slow = file('slow.json', (raw) => raw);
    slow.get(NEED);
    await pass(90);
    expect(slow.get(NEED)).toBe('é'.repeat(20));
    expect(asked.length).toBe(1);
  });

  it('that is not what it should be is said to be so once, and harms nothing', async () => {
    const wrong = file('wrong.json', () => {
      throw new Error('This is not land@1.');
    });
    const stage = watching(() => wrong.get(NEED));
    await pass(600);
    expect(wrong.get(NEED)).toBeUndefined();
    expect(asked.length).toBe(1);
    expect(said).toHaveBeenCalledTimes(1);
    expect(String(said.mock.calls[0])).toContain('land@1');
    stage.end();
  });
});

describe('a book of files', () => {
  const PAGES: Page[] = Array.from({ length: 12 }, (_, i) => {
    return { from: 100 * (i + 1), to: 100 * i, url: `page-${i}.json` };
  });
  const read = (raw: unknown): unknown => raw;
  beforeEach(() => {
    says = async (url) => {
      await new Promise((done) => setTimeout(done, 40));
      return yes(url);
    };
  });

  it('has the page for the moment, and the next one on the way the reader goes', async () => {
    const supply = book(ready(PAGES), read);
    supply.get({ ago: 450, px: 100 });
    supply.get({ ago: 460, px: 100 });
    await pass(1);
    expect(supply.get({ ago: 460, px: 100 })).toBe('page-4.json');
    expect(asked).toContain('page-5.json');
    // while time stands still the way is still the same
    asked = [];
    for (let i = 0; i < 5; i++) supply.get({ ago: 460, px: 100 });
    await pass(1);
    expect(asked).toEqual([]);
  });

  it('lets go of old pages, but never of one that is on a screen or on its way', async () => {
    const supply = book(ready(PAGES), read, { keep: 3 });
    // three stages on one page, each at a time of its own, and no more pages kept than one of them needs
    const moments = [150, 550, 950];
    const gaps: number[] = [];
    const seen = new Set<number>();
    const stages = moments.map((ago) =>
      watching(() => {
        const has = supply.get({ ago, px: 100 }) !== undefined;
        if (has) seen.add(ago);
        else if (seen.has(ago)) gaps.push(ago);
      }),
    );
    await pass(60);
    const settled = asked.length;
    expect(settled).toBeLessThanOrEqual(9);
    expect(new Set(asked).size).toBe(settled);
    await pass(60);
    expect(asked.length).toBe(settled);
    // one of them runs through all of time, and the others keep what they have
    for (const page of PAGES) {
      supply.get({ ago: page.to + 50, px: 100 });
      await pass(5);
    }
    expect(gaps).toEqual([]);
    for (const stage of stages) stage.end();
    // and now nobody looks at the first ones, so they are fetched again if they are wanted
    for (const ago of [1050, 1150, 1050, 1150]) {
      supply.get({ ago, px: 100 });
      await pass(5);
    }
    asked = [];
    supply.get({ ago: 150, px: 100 });
    await pass(1);
    expect(asked).toContain('page-1.json');
  });

  it('asks once for a page that is still on its way, however many have been asked for since', async () => {
    const supply = book(ready(PAGES), read, { keep: 2 });
    for (const page of PAGES) supply.get({ ago: page.to + 50, px: 100 });
    supply.get({ ago: 150, px: 100 });
    await pass(0.5);
    expect(asked.filter((url) => url === 'page-1.json')).toHaveLength(1);
    expect(supply.get({ ago: 150, px: 100 })).toBe('page-1.json');
  });
});

describe('a drawing of the library', () => {
  it('that could not be had is an error for whoever waits for it, and is sent for again', async () => {
    let tries = 0;
    let there = false;
    const library = new Library([
      {
        facts: grain.facts,
        load: async () => {
          tries++;
          return there ? grain : dead();
        },
      },
    ]);
    const waited = library.load('grain').then(
      () => 'came',
      () => 'failed',
    );
    const stage = watching(() => library.get('grain'));
    await pass(1.5);
    expect(await waited).toBe('failed');
    expect(tries).toBe(3);
    there = true;
    await pass(10);
    expect(library.get('grain')).toBe(grain);
    expect(await library.load('grain')).toBe(grain);
    expect(tries).toBe(4);
    stage.end();
  });

  it('that belongs to another thing is said to be so, and is not asked for again', async () => {
    let tries = 0;
    const other: AnyAsset = { ...grain, facts: { ...grain.facts } };
    const library = new Library([
      {
        facts: grain.facts,
        load: async () => {
          tries++;
          return other;
        },
      },
    ]);
    const stage = watching(() => library.get('grain'));
    await pass(600);
    expect(library.get('grain')).toBeUndefined();
    await expect(library.load('grain')).rejects.toThrow('facts of its own');
    expect([tries, said.mock.calls.length]).toEqual([1, 1]);
    await expect(library.load('nothing')).rejects.toThrow('no asset called nothing');
    expect(library.get('nothing')).toBeUndefined();
    expect(await new Library([entry(grain)]).load('grain')).toBe(grain);
    stage.end();
  });
});
