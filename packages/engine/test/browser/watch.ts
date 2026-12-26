/** What a page has going on: what it waits for, what it listens to, and what it holds. */
export interface Watched {
  /** Pictures asked of the browser so far, and how many of them are still being waited for. */
  asked: number;
  /** Milliseconds spent on pictures, for whoever wants to know. It is put back to nothing by them. */
  spent: number;
  readonly waiting: Set<number>;
  readonly timers: Set<number>;
  /** Every canvas that was ever made. One that has been given up has no size. */
  readonly canvases: Set<HTMLCanvasElement>;
  /** What is listened to and observed now, each with a name. */
  readonly ears: Map<object, string>;
  /** The browser loses the next picture that is asked for, as it can when a page has been put away. */
  lose: boolean;
  /** A picture of the browser's own that is not counted. */
  frame(): Promise<number>;
}

/** Runs on the page before anything else does. It is sent there as text, so it leans on nothing outside itself. */
export function watch(): void {
  const ask = window.requestAnimationFrame.bind(window);
  const forget = window.cancelAnimationFrame.bind(window);
  const watched: Watched = {
    asked: 0,
    spent: 0,
    waiting: new Set(),
    timers: new Set(),
    canvases: new Set(),
    ears: new Map(),
    lose: false,
    frame: () => new Promise((done) => ask(done)),
  };
  (window as unknown as { watched: Watched }).watched = watched;

  window.requestAnimationFrame = (call) => {
    watched.asked++;
    if (watched.lose) {
      watched.lose = false;
      return -1;
    }
    const id = ask((time) => {
      watched.waiting.delete(id);
      const began = performance.now();
      call(time);
      watched.spent += performance.now() - began;
    });
    watched.waiting.add(id);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    watched.waiting.delete(id);
    forget(id);
  };

  const later = window.setTimeout.bind(window) as (call: () => void, ms?: number) => number;
  const drop = window.clearTimeout.bind(window) as (id?: number) => void;
  window.setTimeout = ((call: () => void, ms?: number) => {
    const id = later(() => {
      watched.timers.delete(id);
      call();
    }, ms);
    watched.timers.add(id);
    return id;
  }) as typeof window.setTimeout;
  window.clearTimeout = ((id?: number) => {
    watched.timers.delete(id!);
    drop(id);
  }) as typeof window.clearTimeout;

  // --- listeners, each known by what it is on, what it is for and what it calls
  const known = new WeakMap<object, Map<string, object>>();
  const keyOf = (type: string, how: unknown): string =>
    `${type} ${typeof how === 'object' && how ? Boolean((how as AddEventListenerOptions).capture) : Boolean(how)}`;
  const { addEventListener: add, removeEventListener: remove } = EventTarget.prototype;
  EventTarget.prototype.addEventListener = function (type, call, how) {
    if (call) {
      const own = known.get(call) ?? new Map<string, object>();
      known.set(call, own);
      const target = this ?? window;
      const key = `${keyOf(type, how)} ${idOf(target)}`;
      if (!own.has(key)) {
        const ear = {};
        own.set(key, ear);
        watched.ears.set(ear, `${type} on ${nameOf(target)}`);
      }
    }
    add.call(this, type, call, how);
  };
  EventTarget.prototype.removeEventListener = function (type, call, how) {
    const own = call && known.get(call);
    const key = `${keyOf(type, how)} ${idOf(this ?? window)}`;
    const ear = own?.get(key);
    if (ear) {
      own!.delete(key);
      watched.ears.delete(ear);
    }
    remove.call(this, type, call, how as EventListenerOptions);
  };
  const ids = new WeakMap<object, number>();
  let last = 0;
  const idOf = (target: object): number => {
    if (!ids.has(target)) ids.set(target, ++last);
    return ids.get(target)!;
  };
  const nameOf = (target: object): string =>
    target instanceof Element ? target.tagName.toLowerCase() : target.constructor.name;

  // --- observers
  for (const name of ['ResizeObserver', 'IntersectionObserver', 'MutationObserver'] as const) {
    const Real = window[name] as unknown as new (
      ...args: unknown[]
    ) => { observe(): void; disconnect(): void };
    (window as unknown as Record<string, unknown>)[name] = class extends Real {
      override observe(...args: unknown[]): void {
        watched.ears.set(this, name);
        (super.observe as (...args: unknown[]) => void)(...args);
      }
      override disconnect(): void {
        watched.ears.delete(this);
        super.disconnect();
      }
    };
  }

  // --- canvases
  const make = document.createElement.bind(document) as (name: string, how?: unknown) => HTMLElement;
  document.createElement = ((name: string, how?: unknown) => {
    const made = make(name, how);
    if (made instanceof HTMLCanvasElement) watched.canvases.add(made);
    return made;
  }) as typeof document.createElement;
}
