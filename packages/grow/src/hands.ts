import type { Cell } from './cells.ts';
import type { Nature } from './rules.ts';
import { Seeds } from './seeds.ts';
import type { Kept, Tile } from './tile.ts';

/** A square that is wanted, for which years, how long something has to last to be on it, and what has to be left free. */
export interface Ask {
  readonly cell: Cell;
  readonly from: number;
  readonly to: number;
  readonly brief: number;
  readonly kept: readonly Kept[];
}
/** Somebody who grows squares beside the page, so that the page never has to wait for them. */
export interface Hand {
  /** How many it has been asked for and not given yet. */
  readonly busy: number;
  grow(ask: Ask, done: (tile: Tile | undefined) => void): void;
  stop(): void;
}

/** What goes between the page and a worker. Settings go by their numbers, as both sides have all of them. */
type Sent = Omit<Tile, 'setting' | 'settings'> & { readonly settings: readonly number[] };
export type ToHand =
  { readonly nature: Nature; readonly radius: number | undefined } | (Ask & { readonly id: number });
export interface FromHand {
  readonly id: number;
  readonly tile: Sent | undefined;
  /** The place of its own setting in the list. */
  readonly own: number;
}

/** What a worker does. It keeps nothing but the rules. */
export function working(send: (answer: FromHand, move: ArrayBuffer[]) => void): (asked: ToHand) => void {
  let seeds: Seeds | undefined;
  let numbers = new Map<unknown, number>();
  return (asked) => {
    if ('nature' in asked) {
      seeds = new Seeds(asked.nature, asked.radius);
      numbers = new Map(asked.nature.settings.map((s, i) => [s, i]));
      return;
    }
    const { id, cell, from, to, brief, kept } = asked;
    const tile = seeds?.grow(cell, from, to, brief, kept);
    if (!tile) {
      send({ id, tile: undefined, own: 0 }, []);
      return;
    }
    const { setting, settings, ...rest } = tile;
    const move = [...Object.values(tile.ground), ...Object.values(tile.things)]
      .filter((a) => ArrayBuffer.isView(a))
      .map((a) => a.buffer as ArrayBuffer);
    const numbered = settings.map((s) => numbers.get(s)!);
    send({ id, tile: { ...rest, settings: numbered }, own: numbers.get(setting)! }, move);
  };
}

/** The part of a worker that is needed here, so that something else can stand in for one. */
export interface Post {
  postMessage(message: ToHand): void;
  addEventListener(name: 'message', heard: (e: MessageEvent<FromHand>) => void): void;
  terminate(): void;
}
export function handOf(nature: Nature, worker: Post, radius?: number): Hand {
  const open = new Map<number, (tile: Tile | undefined) => void>();
  let count = 0;
  worker.postMessage({ nature, radius });
  worker.addEventListener('message', ({ data: { id, tile, own } }) => {
    const done = open.get(id);
    open.delete(id);
    const settings = nature.settings;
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
