import { type Clock, type Inks, type Now, onArrival, readInks } from '@hkp/engine';
import type { Figure } from './figure.ts';

/** How long the drawing of figures may take in one picture, in milliseconds. What is left over comes in the next. */
const BUDGET = 7;
/** While nothing changes but the drawings themselves there is a picture every so many seconds, and no oftener. */
const REST = 1 / 30;

/**
 * How the page goes on. `free` is as it is in front of the reader. While it is `calm` nothing on it moves by itself, but what
 * is still missing is drawn. While it is `halted` nothing is.
 */
type Going = 'free' | 'calm' | 'halted';

/**
 * Many small living drawings on one page, with one clock. Only those near the screen are drawn, and of those only the ones
 * that would look different, so a page of sixty costs about as much as the handful that are moving.
 */
export class Press {
  readonly clock: Clock;
  readonly #near = new Set<Figure>();
  readonly #waited = new Map<Figure, number>();
  readonly #onTurn: (now: Now) => void;
  readonly #quiet = matchMedia('(prefers-reduced-motion: reduce)');
  readonly #sight: IntersectionObserver;
  readonly #of = new Map<Element, Figure>();
  readonly #ends: (() => void)[] = [];
  #inks: Inks;
  #seconds = 0;
  #frame = 0;
  #last = 0;
  #going: Going = 'halted';
  #touched = false;
  /** Something has changed besides the seconds. */
  #called = true;
  #ago = -1;
  /** How long the drawing took in each of the last pictures, in milliseconds. */
  readonly spent: number[] = [];

  constructor(clock: Clock, figures: readonly Figure[], onTurn: (now: Now) => void) {
    this.clock = clock;
    this.#onTurn = onTurn;
    this.#inks = readInks(document.documentElement);
    this.#sight = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          const figure = this.#of.get(target)!;
          if (isIntersecting) {
            this.#near.add(figure);
            figure.come();
          } else if (this.#going === 'free') {
            this.#near.delete(figure);
            figure.rest();
          }
        }
        this.wake();
      },
      // a little more than the screen, so that nothing is seen to be drawn as the page is scrolled
      { rootMargin: '40% 0px' },
    );
    const spoil = (): void => {
      for (const figure of figures) figure.spoil();
      this.wake();
    };
    const recolour = (): void => {
      this.#inks = readInks(document.documentElement);
      spoil();
    };
    const root = new MutationObserver(recolour);
    root.observe(document.documentElement, { attributes: true, attributeFilter: ['data-surface'] });
    const scheme = matchMedia('(prefers-color-scheme: dark)');
    scheme.addEventListener('change', recolour);
    this.#quiet.addEventListener('change', spoil);
    document.fonts.addEventListener('loadingdone', spoil);
    this.#ends.push(
      () => root.disconnect(),
      () => scheme.removeEventListener('change', recolour),
      () => this.#quiet.removeEventListener('change', spoil),
      () => document.fonts.removeEventListener('loadingdone', spoil),
      onArrival(() => {
        for (const figure of figures) figure.heed();
        this.wake();
      }),
    );
  }

  /** The reader has asked for less motion. */
  get still(): boolean {
    return this.#quiet.matches;
  }

  get now(): Now {
    const { ago, span, pace } = this.clock;
    return { ago, span, pace, seconds: this.#seconds };
  }

  /** Begin to watch for a figure coming near the screen. */
  watch(element: Element, figure: Figure): void {
    this.#of.set(element, figure);
    this.#sight.observe(element);
  }

  /** The reader has a hand on time, so there is another picture coming. */
  set touched(is: boolean) {
    this.#touched = is;
    this.wake();
  }

  /** The page is in front of the reader. */
  run(): void {
    this.#going = 'free';
    // what has left the screen since it was last so has not been put away, and is looked for now
    for (const element of this.#of.keys()) {
      this.#sight.unobserve(element);
      this.#sight.observe(element);
    }
    this.wake();
  }

  /** The page goes by as a whole, on the way in to a drawing or out of one. What has gone off the screen by that is kept. */
  calm(): void {
    this.#going = 'calm';
    this.wake();
  }

  /** Another page is in front. */
  halt(): void {
    this.#going = 'halted';
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
    this.#last = 0;
  }

  /** Something has changed. */
  wake(): void {
    this.#called = true;
    this.#ask();
  }

  /** Bring everything that is near the screen up to date at once, however long it takes. */
  proof(): void {
    this.#print(Number.POSITIVE_INFINITY, new Set());
    this.#onTurn(this.now);
  }

  end(): void {
    this.halt();
    this.#sight.disconnect();
    for (const end of this.#ends) end();
  }

  #ask(): void {
    if (this.#going !== 'halted' && !this.#frame)
      this.#frame = requestAnimationFrame((time) => this.#turn(time));
  }

  #turn(time: number): void {
    this.#frame = 0;
    if (this.#going === 'calm') {
      this.#last = 0;
      if (this.#print(BUDGET, new Set())) this.wake();
      return;
    }
    // after a wait the seconds go on from where they were, and do not catch up
    const dt = this.#last ? Math.min((time - this.#last) / 1000, 0.1) : 0;
    if (!this.#called && !this.#touched && !this.clock.moving && this.#last && dt < REST - 0.004) {
      this.#ask();
      return;
    }
    this.#last = time;
    this.#called = false;
    this.clock.tick(dt);
    if (!this.still) this.#seconds += dt;
    const { now, still } = this;
    const carried = new Set([...this.#near].filter((figure) => figure.tick(dt, now, still)));
    const behind = this.#print(BUDGET, carried);
    this.#onTurn(now);
    const alive = carried.size > 0 || (!still && [...this.#near].some((figure) => figure.moves));
    if (behind) this.wake();
    else if (alive || this.#touched || this.clock.moving) this.#ask();
    else this.#last = 0;
  }

  /**
   * Draw what has to be drawn, those that have waited longest first. Says whether any had to be left for later. `carried` are
   * those in which something has moved by itself.
   */
  #print(budget: number, carried: ReadonlySet<Figure>): boolean {
    const { now, still } = this;
    const began = performance.now();
    const moved = now.ago !== this.#ago;
    this.#ago = now.ago;
    const due = [];
    for (const figure of this.#near) {
      const waited = this.#waited.get(figure) ?? 0;
      const bodies = figure.look(now, still, moved || waited > 0 || carried.has(figure));
      if (bodies) due.push({ figure, bodies, waited });
    }
    due.sort((a, b) => b.waited - a.waited);
    const dpr = Math.min(devicePixelRatio || 1, 3);
    let left = 0;
    for (const { figure, bodies, waited } of due) {
      if (performance.now() - began > budget) {
        this.#waited.set(figure, waited + 1);
        left++;
        continue;
      }
      figure.print(bodies, now, this.#inks, dpr);
      this.#waited.delete(figure);
    }
    this.spent.push(performance.now() - began);
    if (this.spent.length > 240) this.spent.shift();
    return left > 0;
  }
}
