import type { Engraver, Mat } from '@hkp/solid';
import { turned } from '@hkp/solid';
import type { Level, Sure } from './level.ts';
import { levels } from './levels/index.ts';

export type { Hue } from './forms/form.ts';
export type { Level, Seen, Sure, Word } from './level.ts';
export { levels } from './levels/index.ts';
export { SHADES } from './living.ts';
export type { Step } from './step.ts';
export { chain, wayDown } from './way.ts';

export interface Look {
  /** Metres from the eye to the point it looks at. */
  readonly high: number;
  /** The lens: how many pixels a thing is on the page that is as wide as it is far. */
  readonly focal: number;
  readonly turn: Mat;
  /** Where the point stands on the page. */
  readonly middle: readonly [x: number, y: number];
  readonly page: readonly [wide: number, tall: number];
  readonly sec: number;
  readonly dt: number;
  readonly dark: boolean;
}
export interface Here {
  readonly name: string;
  readonly say: string;
  readonly sure: Sure;
}
/** A word on the page, and how much of it is there. */
export interface Said {
  readonly name: string;
  readonly x: number;
  readonly y: number;
  readonly ink: number;
  readonly measure?: true;
}

/** From 0 to 1 while `x` goes from `a` to `b`, by its powers of ten, whichever of them is larger. */
const grows = (a: number, b: number, x: number): number => {
  const u = Math.min(1, Math.max(0, Math.log(x / a) / Math.log(b / a)));
  return u * u * (3 - 2 * u);
};

type Show = ReturnType<Level['begin']>;
/** A size is made ready when the page is no more than so many times as tall as it is when that size comes in. */
const AHEAD = 100;

/** Everything below the skin of a leaf. The page is begun by whoever owns the engraver. */
export class Depths {
  here: Here | undefined;
  readonly said: Said[] = [];
  readonly #engraver: Engraver;
  readonly #seed: number;
  readonly #levels: readonly Level[];
  readonly #alive = new Map<string, Show>();
  /** The sizes whose shapes are on the graphics chip. */
  readonly #ready = new Set<string>();

  constructor(engraver: Engraver, seed = 1, which: readonly Level[] = levels) {
    this.#engraver = engraver;
    this.#seed = seed;
    this.#levels = [...which].sort((a, b) => b.unit * b.from - a.unit * a.from);
  }
  /** Whether there is anything to see from there. */
  shows(high: number, focal: number, tall: number): boolean {
    const metres = (high * tall) / focal;
    return this.#levels.some((l) => metres < l.unit * l.from && metres > l.unit * l.to);
  }

  #begun(level: Level): Show {
    let show = this.#alive.get(level.id);
    if (!show) {
      show = level.begin(this.#seed);
      this.#alive.set(level.id, show);
    }
    return show;
  }
  /**
   * Makes something ready that the reader will soon come to, one thing each time it is asked, so that no picture has to wait
   * long. It can be asked before there is anything to see.
   */
  ahead({ high, focal, turn, page, sec, dark }: Look): void {
    const metres = (high * page[1]) / focal;
    const near = this.#levels.filter(
      (l) =>
        l.from > l.to &&
        metres < l.unit * l.from * AHEAD &&
        metres > (l.unit * l.to) / AHEAD &&
        !this.#ready.has(l.id),
    );
    if (!near.length) return;
    const off = (l: Level): number => Math.abs(Math.log(metres / (l.unit * l.from)));
    const level = near.reduce((a, b) => (off(b) < off(a) ? b : a));
    if (!this.#alive.has(level.id)) {
      this.#begun(level);
      return;
    }
    // as it will be when it has just come in
    const tall = level.from * 0.8;
    const px = page[1] / tall;
    this.#engraver.ready(this.#begun(level)({ px, tall, wide: page[0] / px, turn, sec, dt: 0, dark }));
    this.#ready.add(level.id);
  }
  /** Lets go of everything that was made. If the reader comes back it is made again, and is the same. */
  forget(): void {
    for (const id of this.#alive.keys()) this.#engraver.forget(id);
    this.#alive.clear();
    this.#ready.clear();
  }

  show(look: Look): void {
    const { high, focal, turn, middle, page, sec, dt, dark } = look;
    this.said.length = 0;
    this.here = undefined;
    let least = Number.POSITIVE_INFINITY;
    let late = false;
    const parts: { level: Level; pieces: ReturnType<Show>; px: number; ink: number }[] = [];
    for (const level of this.#levels) {
      const px = (focal / high) * level.unit;
      const tall = page[1] / px;
      // the smallest of the things that are large enough to be looked at gives its name
      if (tall < level.named && level.named * level.unit < least) {
        this.here = level;
        least = level.named * level.unit;
      }
      if (tall > level.from || tall < level.to) continue;
      late ||= !this.#alive.has(level.id);
      const pieces = this.#begun(level);
      const ink = grows(level.from, level.from / 2.2, tall) * grows(level.to, level.to * 3, tall);
      parts.push({ level, pieces: pieces({ px, tall, wide: page[0] / px, turn, sec, dt, dark }), px, ink });
      for (const w of level.words ?? []) {
        const ink = grows(w.from, w.from / 1.5, tall) * grows(w.to, w.to * 1.5, tall);
        const v = turned(turn, w.at);
        const k = focal / (focal - v[2] * px);
        if (ink < 0.02 || k < 0 || k > 2.2) continue;
        const [x, y] = [middle[0] + v[0] * px * k, middle[1] - v[1] * px * k];
        if (x > 0 && y > 0 && x < page[0] && y < page[1])
          this.said.push({ name: w.name, x, y, ink, ...(w.measure && { measure: true }) });
      }
    }
    // what is only partly there comes last, so that the rest is seen through it
    parts.sort((a, b) => b.ink - a.ink);
    for (const { level, pieces, px, ink } of parts)
      this.#engraver.thing(level.id, pieces, { at: [middle[0], middle[1], 0], px, turn, ink, far: focal });
    if (!late) this.ahead(look);
  }
}
