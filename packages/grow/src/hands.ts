import type { Cell } from './cells.ts';
import { known, type Nature, type Older, type Setting } from './rules.ts';
import { Seeds } from './seeds.ts';
import type { Kept, Tile } from './tile.ts';

/** A square that is wanted, for which years, how long something has to last to be on it, and what has to be left free. */
export interface Ask {
  readonly cell: Cell;
  readonly from: number;
  readonly to: number;
  readonly brief: number;
  readonly kept: readonly Kept[];
  /** The date that what is known has to be right for. */
  readonly date: number;
}
/** Somebody who grows squares beside the page, so that the page never has to wait for them. */
export interface Hand {
  /** How many it has been asked for and not given yet. */
  readonly busy: number;
  grow(ask: Ask, done: (tile: Tile | undefined) => void): void;
  stop(): void;
}

/** What goes between the page and a worker. A setting is sent once, with the first square that is in it, and is a number from then on. */
type Sent = Omit<Tile, 'setting' | 'settings'> & { readonly settings: readonly number[] };
export type ToHand =
  { readonly start: unknown; readonly radius: number | undefined } | (Ask & { readonly id: number });
export interface FromHand {
  readonly id: number;
  readonly tile: Sent | undefined;
  /** The number of its own setting, and the settings that have no number yet on the other side. */
  readonly own: number;
  readonly fresh: readonly Setting[];
}

/**
 * What a worker does. It keeps nothing but the rules. `rules` makes those from what the page sends first, for a worker that reads
 * them for itself. Without it, the page sends all of them.
 */
export function working(
  send: (answer: FromHand, move: ArrayBuffer[]) => void,
  rules: (start: never) => Nature | Promise<Nature> = (start) => start,
): (asked: ToHand) => void {
  let seeds: Seeds | undefined;
  let older: Older | undefined;
  let reading = false;
  const waiting: (Ask & { readonly id: number })[] = [];
  const numbers = new Map<Setting, number>();
  const grow = (ask: Ask & { readonly id: number }): void => {
    const { id, cell, from, to, brief, kept, date } = ask;
    if (!seeds || (older && from < older.before)) {
      waiting.push(ask);
      if (seeds) more();
      return;
    }
    const first = seeds.reads(cell, from);
    if (first) {
      void first.then(() => grow(ask));
      return;
    }
    const tile = seeds.grow(cell, from, to, brief, kept, date);
    if (!tile) {
      send({ id, tile: undefined, own: 0, fresh: [] }, []);
      return;
    }
    const { setting, settings, ...rest } = tile;
    // while one map gives way to the next, a setting can be there twice
    const fresh = [...new Set(settings)].filter((s) => !numbers.has(s));
    for (const s of fresh) numbers.set(s, numbers.size);
    const move = [...Object.values(tile.ground), ...Object.values(tile.things)]
      .filter((a) => ArrayBuffer.isView(a))
      .map((a) => a.buffer as ArrayBuffer);
    const numbered = settings.map((s) => numbers.get(s)!);
    send({ id, tile: { ...rest, settings: numbered }, own: numbers.get(setting)!, fresh }, move);
  };
  let round: number | undefined;
  const begin = (nature: Nature, radius: number | undefined): void => {
    [seeds, older, round] = [new Seeds(nature, radius), nature.older, radius];
    waiting.splice(0).forEach(grow);
  };
  /** Reads what there is about older times, the first time that somebody goes there. */
  const more = (): void => {
    if (reading) return;
    reading = true;
    const done = (nature?: Nature): void => {
      // if it does not come, the land is as it would be without it
      older = undefined;
      if (nature) begin(known(nature), round);
      else waiting.splice(0).forEach(grow);
    };
    older!.read().then(done, () => done());
  };
  return (asked) => {
    if ('id' in asked) {
      grow(asked);
      return;
    }
    const nature = rules(asked.start as never);
    if (nature instanceof Promise) void nature.then((n) => begin(n, asked.radius));
    else begin(nature, asked.radius);
  };
}

/** The part of a worker that is needed here, so that something else can stand in for one. */
export interface Post {
  postMessage(message: ToHand): void;
  addEventListener(name: 'message', heard: (e: MessageEvent<FromHand>) => void): void;
  terminate(): void;
}
/** `start` is what the worker makes its rules from, which are the rules themselves unless it is one that reads them. */
export function handOf(start: unknown, worker: Post, radius?: number): Hand {
  const open = new Map<number, (tile: Tile | undefined) => void>();
  const settings: Setting[] = [];
  let count = 0;
  worker.postMessage({ start, radius });
  worker.addEventListener('message', ({ data: { id, tile, own, fresh } }) => {
    const done = open.get(id);
    open.delete(id);
    settings.push(...fresh);
    done?.(
      tile && {
        ...tile,
        settings: tile.settings.map((n) => settings[n]!),
        setting: settings[own]!,
      },
    );
  });
  return {
    get busy() {
      return open.size;
    },
    grow(ask, done) {
      open.set(count, done);
      worker.postMessage({ ...ask, id: count++ });
    },
    stop: () => worker.terminate(),
  };
}
/** So many workers of the browser, each with the rules. Two are enough for a phone, and more would take the time of the page. */
export const hands = (nature: Nature, many = 2, radius?: number): Hand[] =>
  Array.from({ length: many }, () =>
    handOf(nature, new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), radius),
  );
