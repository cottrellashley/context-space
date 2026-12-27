import { grow } from './columns.ts';

/**
 * A part of a file: the name of the file, how many bytes from its beginning, how many bytes long, and the sum by which
 * its packing can tell whether anything in it was changed, if that is known.
 */
export type Part = readonly [file: string, at: number, size: number, check?: number];
export interface How {
  readonly stop?: AbortSignal;
  /** Goes round every copy that is kept on the way, because one of them is broken. */
  readonly again?: boolean;
}
/** Fetches a file, or `size` bytes of it from `at`. */
export type Get = (
  file: string,
  spot?: readonly [at: number, size: number],
  how?: How,
) => Promise<Uint8Array>;

/** What came is not what was asked for. Asking again may help. */
export class Broken extends Error {}
/** It is not there, or not any more. Asking again does not help, but a newer block may. */
export class Gone extends Error {}

export interface Care {
  readonly ask?: typeof fetch;
  /** A server that cannot send a part may send the whole file, if it is no longer than this many bytes. */
  readonly whole?: number;
  /** Parts that lie closer together than this many bytes come in one go, up to `most` bytes. */
  readonly gap?: number;
  readonly most?: number;
  /** So many requests at the same time. */
  readonly atOnce?: number;
  /** How long to wait before asking again, in milliseconds. */
  readonly waits?: readonly number[];
}

/** Takes parts from files that are here already. */
export const getWith =
  (read: (file: string) => Uint8Array | undefined): Get =>
  async (file, spot) => {
    const bytes = read(file);
    if (!bytes) throw new Gone(`${file} is not there`);
    return spot ? bytes.subarray(spot[0], spot[0] + spot[1]) : bytes;
  };

interface Waiting {
  readonly at: number;
  readonly size: number;
  readonly stop: AbortSignal | undefined;
  readonly done: (bytes: Uint8Array) => void;
  readonly fail: (why: unknown) => void;
}

/**
 * Fetches parts of files that lie in one folder. Whatever a server does, nothing wrong is handed on and no large file
 * comes by accident: the answer has to say that it is the part that was asked for, and has to be as long.
 */
export function getFrom(
  folder: string,
  {
    ask = (...of) => fetch(...of),
    whole = 8 * 2 ** 20,
    gap = 16_384,
    most = 2 ** 20,
    atOnce = 12,
    waits = [150, 600],
  }: Care = {},
): Get {
  const files = new Map<string, Promise<Uint8Array>>();
  const lists = new Map<string, Waiting[]>();
  let busy = 0;
  const queue: (() => void)[] = [];
  const turn = async <T>(work: () => Promise<T>): Promise<T> => {
    if (busy >= atOnce) await new Promise<void>((ok) => queue.push(ok));
    else busy++;
    try {
      return await work();
    } finally {
      const next = queue.shift();
      if (next) next();
      else busy--;
    }
  };
  /** Asks, and asks again if the line or the server fails. */
  const trying = async <T>({ stop, again }: How, work: (fresh: boolean) => Promise<T>): Promise<T> => {
    for (let i = 0; ; i++) {
      try {
        return await turn(() => work(i > 0 || !!again));
      } catch (e) {
        if (stop?.aborted || e instanceof Gone || e instanceof RangeError || i >= waits.length) throw e;
        await new Promise((ok) => setTimeout(ok, waits[i]));
      }
    }
  };
  const answer = async (file: string, fresh: boolean, stop: AbortSignal | undefined, range?: string) => {
    const got = await ask(`${folder}/${file}`, {
      ...(range && { headers: { Range: range } }),
      ...(stop && { signal: stop }),
      ...(fresh && { cache: 'reload' as const }),
    });
    if (got.ok) return got;
    void got.body?.cancel();
    if (got.status === 404 || got.status === 410 || got.status === 416)
      throw new Gone(`${file} is not there (${got.status})`);
    throw new Broken(`${file}: the server says ${got.status}`);
  };
  /** Reads an answer, and stops as soon as it is longer than it may be. */
  const read = async (file: string, got: Response, most: number): Promise<Uint8Array> => {
    const says = Number(got.headers.get('Content-Length') ?? 0);
    if (says > most) {
      void got.body?.cancel();
      throw new RangeError(`${file} has ${says} bytes, which is too much to take whole`);
    }
    const reader = got.body?.getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    for (let r = await reader?.read(); r && !r.done; r = await reader?.read()) {
      size += r.value.length;
      if (size > most) {
        void reader!.cancel();
        throw new RangeError(`${file} has more than ${most} bytes, which is too much to take whole`);
      }
      parts.push(r.value);
    }
    if (parts.length === 1) return parts[0]!;
    const out = new Uint8Array(size);
    let at = 0;
    for (const p of parts) {
      out.set(p, at);
      at += p.length;
    }
    return out;
  };
  /** A whole file, once for all who want something from it. Only a few are kept. */
  const all = (file: string, make: () => Promise<Uint8Array>): Promise<Uint8Array> => {
    let one = files.get(file);
    if (!one) {
      one = make();
      files.set(file, one);
      one.catch(() => files.delete(file));
      for (const old of files.keys()) if (files.size > 8) files.delete(old);
    }
    return one;
  };
  const cutFrom = (file: string, bytes: Uint8Array, at: number, size: number): Uint8Array => {
    if (at + size > bytes.length) throw new Gone(`${file} is shorter than it should be`);
    return bytes.subarray(at, at + size);
  };

  const part = (file: string, at: number, size: number, how: How): Promise<Uint8Array> => {
    if (how.again) files.delete(file);
    return trying(how, async (fresh) => {
      const kept = files.get(file);
      if (kept) return cutFrom(file, await kept, at, size);
      const got = await answer(file, fresh, how.stop, `bytes=${at}-${at + size - 1}`);
      if (got.status !== 206) {
        // this server sends only whole files. Whoever comes second does not take it a second time
        if (files.has(file)) void got.body?.cancel();
        return cutFrom(file, await all(file, () => read(file, got, whole)), at, size);
      }
      // another site can hide this line, and then the length and the sum have to do
      const says = /bytes (\d+)-(\d+)\//.exec(got.headers.get('Content-Range') ?? '');
      if (says && (Number(says[1]) !== at || Number(says[2]) !== at + size - 1)) {
        void got.body?.cancel();
        throw new Broken(`${file}: bytes ${says[1]} to ${says[2]} came, and not ${at} to ${at + size - 1}`);
      }
      const bytes = await read(file, got, size).catch((e) => {
        throw e instanceof RangeError ? new Broken(`${file}: more came than was asked for`) : e;
      });
      if (bytes.length !== size) throw new Broken(`${file}: ${bytes.length} bytes came, and not ${size}`);
      return bytes;
    });
  };

  /** Sends off all that was asked for in one breath, with neighbours in one go. */
  const send = (file: string): void => {
    const list = lists.get(file)!.sort((a, b) => a.at - b.at);
    lists.delete(file);
    for (let i = 0; i < list.length; ) {
      const [first, at] = [i, list[i]!.at];
      let end = at;
      for (; i < list.length; i++) {
        const { at: next, size } = list[i]!;
        if (i > first && (next - end > gap || next + size - at > most)) break;
        end = Math.max(end, next + size);
      }
      const some = list.slice(first, i);
      // it is called off only when nobody waits for any of it
      const off = new AbortController();
      let left = some.length;
      const leave = (): void => void (--left || off.abort());
      for (const w of some) w.stop?.addEventListener('abort', leave, { once: true });
      part(file, at, end - at, { stop: off.signal })
        .then((bytes) => {
          for (const w of some) w.done(bytes.subarray(w.at - at, w.at - at + w.size));
        })
        .catch((e) => {
          for (const w of some) w.fail(e);
        })
        .finally(() => {
          for (const w of some) w.stop?.removeEventListener('abort', leave);
        });
    }
  };

  return (file, spot, how = {}) => {
    if (!spot) return trying(how, async (fresh) => read(file, await answer(file, fresh, how.stop), whole));
    if (how.again) return part(file, ...spot, how);
    return new Promise((done, fail) => {
      if (how.stop?.aborted) {
        fail(how.stop.reason);
        return;
      }
      how.stop?.addEventListener('abort', () => fail(how.stop!.reason), { once: true });
      let list = lists.get(file);
      if (!list) {
        list = [];
        lists.set(file, list);
        queueMicrotask(() => send(file));
      }
      list.push({ at: spot[0], size: spot[1], stop: how.stop, done, fail });
    });
  };
}

/** The sum that stands at the end of everything that is packed, and how long it is once unpacked. */
export function endOf(bytes: Uint8Array): readonly [check: number, room: number] {
  const v = new DataView(bytes.buffer, bytes.byteOffset + bytes.length - 8, 8);
  return [v.getUint32(0, true), v.getUint32(4, true)];
}

/** Fetches a part and unpacks it. If anything in it is wrong, it is fetched once more, past all copies on the way. */
export async function open(get: Get, [file, at, size, check]: Part, stop?: AbortSignal): Promise<Uint8Array> {
  for (const again of [false, true]) {
    const bytes = await get(file, [at, size], { ...(stop && { stop }), again });
    try {
      if (check !== undefined && endOf(bytes)[0] !== check) throw new Error('These are other bytes');
      // unpacking works the sum out anew, so a single wrong bit is found here
      return await grow(bytes);
    } catch (e) {
      if (again) throw new Broken(`${file}, ${size} bytes from ${at}: ${(e as Error).message}`);
    }
  }
  throw new Error('Nobody comes here');
}

/** Things that were fetched not long ago. What failed is not kept, so that it can be asked for again. */
export class Recent<T> {
  readonly #kept = new Map<string, Promise<T>>();
  readonly #most: number;
  constructor(most: number) {
    this.#most = most;
  }
  get(name: string, make: () => Promise<T>): Promise<T> {
    const one = this.#kept.get(name) ?? make();
    // the last one used stands at the end
    this.#kept.delete(name);
    this.#kept.set(name, one);
    one.catch(() => {
      if (this.#kept.get(name) === one) this.#kept.delete(name);
    });
    for (const old of this.#kept.keys()) {
      if (this.#kept.size <= this.#most) break;
      this.#kept.delete(old);
    }
    return one;
  }
  drop(name: string): void {
    this.#kept.delete(name);
  }
}
