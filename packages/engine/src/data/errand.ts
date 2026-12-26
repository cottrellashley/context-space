import { arrived, expected } from './arrival.ts';

/** How long before what could not be had is asked for again, in milliseconds. It gets twice as long each time. */
const PAUSE = { first: 2000, most: 30_000 };
/** When nothing has been heard for so long, in milliseconds, the line is taken to be dead. */
const SILENCE = 12_000;
/** The answers that may be another one the next time, although they lay the fault on whoever asks. */
const PASSING: readonly number[] = [408, 425, 429];

/** There was an answer, and it would be the same the next time. So there is no use in asking again. */
export class Refused extends Error {}

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms));

/** Ask up to three times, because a phone on a train loses a request now and then. */
export async function patiently<T>(ask: () => Promise<T>, pause = 400): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await ask();
    } catch (error) {
      if (i === 2 || error instanceof Refused) throw error;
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
  const line = new AbortController();
  let dead: ReturnType<typeof setTimeout> | undefined;
  // a large file on a slow line takes long, and is left to it for as long as there is something to be heard
  const listen = (): void => {
    clearTimeout(dead);
    dead = setTimeout(() => line.abort(new Error(`Nothing more was heard of ${url}.`)), SILENCE);
  };
  try {
    listen();
    const answer = await fetch(url, { signal: line.signal });
    const { ok, status, body } = answer;
    const what = `${url} answered ${status}.`;
    if (status >= 400 && status < 500 && !PASSING.includes(status)) throw new Refused(what);
    if (!ok) throw new Error(what);
    if (!body) return await answer.json();
    const reader = body.getReader();
    const letters = new TextDecoder();
    let text = '';
    for (;;) {
      listen();
      const { done, value } = await reader.read();
      if (done) return JSON.parse(text + letters.decode());
      text += letters.decode(value, { stream: true });
    }
  } finally {
    clearTimeout(dead);
  }
}

/**
 * Something that has to be fetched, and is asked for until it is there. A phone loses the network in a tunnel and finds it
 * again at the other end. So what could not be had is asked for again after a while, if anybody still needs it.
 */
export class Errand<T> {
  /** What was to be fetched, once it is there. */
  value: T | undefined;
  readonly #name: string;
  readonly #ask: () => Promise<T>;
  /** It has been asked for, and that is neither over nor to be forgotten yet. */
  #way: Promise<T> | undefined;
  #failures = 0;

  /** `name` is what it is called when it has to be said that it could not be had. */
  constructor(name: string, ask: () => Promise<T>) {
    this.#name = name;
    this.#ask = ask;
  }

  /** What was to be fetched, if it is there. If it is not it is sent for, and `onArrival` tells when it has come. */
  get(): T | undefined {
    if (!this.#way) this.load();
    return this.value;
  }

  /** The same for whoever can wait for it. It is an error if it cannot be had now. */
  load(): Promise<T> {
    if (this.#way) return this.#way;
    const way = patiently(this.#ask).then((value) => {
      this.value = value;
      return value;
    });
    this.#way = way;
    expected(way);
    way.then(arrived, (error: unknown) => this.#fail(error));
    return way;
  }

  #fail(error: unknown): void {
    if (this.#failures === 0) console.error(`Could not load ${this.#name}.`, error);
    if (error instanceof Refused) return;
    const again = (): void => {
      clearTimeout(timer);
      globalThis.removeEventListener?.('online', again);
      this.#way = undefined;
      // whatever is on a screen and still needs it is drawn again, and asks for it
      arrived();
    };
    const timer = setTimeout(again, Math.min(PAUSE.first * 2 ** this.#failures, PAUSE.most));
    globalThis.addEventListener?.('online', again);
    this.#failures++;
  }
}
