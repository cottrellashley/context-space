import { surfaceOf } from '@hkp/minimap';
import { Engraver, type Mat, type Piece } from '@hkp/solid';

/** How a picture is to be drawn just now. */
export interface Scene {
  readonly pieces: readonly Piece[];
  /** The middle of the thing, how tall it is in pixels, and how it is turned. */
  readonly at: readonly [x: number, y: number];
  readonly px: number;
  readonly turn: Mat;
  readonly sec: number;
}
/** One picture in a page. */
export interface Picture {
  readonly key: string;
  readonly canvas: HTMLCanvasElement;
  readonly width: number;
  readonly height: number;
  /** So many seconds go by. Says whether there is anything new to draw. */
  step(dt: number, dark: boolean): boolean;
  scene(): Scene;
  /** Whatever is written over it. */
  over(c: CanvasRenderingContext2D, dark: boolean): void;
}

/**
 * How often the small pictures are drawn. They give way: when the page can't keep up, each is drawn in every second,
 * third or fourth frame, in turns, so that whatever else moves on the page goes on smoothly.
 */
export class Turns {
  every = 1;
  #gap = 1 / 60;
  #since = 0;
  /** A frame has come, so many seconds after the last one. */
  frame(gap: number): void {
    // a page that was away for a while says nothing about how fast it is
    if (gap > 0.25) return;
    this.#gap += (gap - this.#gap) * 0.06;
    this.#since += gap;
    if (this.#since < 0.7) return;
    if (this.#gap > 1 / 42 && this.every < 4) this.every++;
    else if (this.#gap < 1 / 54 && this.every > 1) this.every--;
    else return;
    this.#since = 0;
  }
}

const board = (): boolean => {
  const { surface, theme } = document.documentElement.dataset;
  if (surface) return surface === 'board';
  if (theme) return theme === 'dark';
  return getComputedStyle(document.documentElement).getPropertyValue('--surface').trim() === 'board';
};

/**
 * Draws every small picture of a page with one graphics context, because a browser gives a page only a few of them. Each
 * picture is drawn on the same hidden sheet and copied to its own place at once.
 */
class Stage {
  readonly #sheet = document.createElement('canvas');
  #engraver: Engraver | undefined;
  #asked = false;
  readonly #on = new Map<Picture, number>();
  readonly #turns = new Turns();
  #dark: boolean | undefined;
  #last = 0;
  #count = 0;
  #frame = 0;

  /** Says whether this browser can draw at all. */
  get can(): boolean {
    if (!this.#asked) {
      this.#asked = true;
      this.#engraver = Engraver.on(this.#sheet, surfaceOf(false));
    }
    return !!this.#engraver;
  }
  /** It has come on the screen. */
  show(p: Picture): void {
    if (!this.can || this.#on.has(p)) return;
    this.#on.set(p, 0);
    if (!this.#frame) {
      this.#last = performance.now();
      this.#frame = requestAnimationFrame(this.#go);
    }
  }
  /** It has left the screen. */
  hide(p: Picture): void {
    this.#on.delete(p);
  }
  /** It will not come back. */
  drop(p: Picture): void {
    this.hide(p);
    this.#engraver?.forget(p.key);
  }

  readonly #go = (now: number): void => {
    if (!this.#on.size) {
      this.#frame = 0;
      return;
    }
    this.#frame = requestAnimationFrame(this.#go);
    const gap = (now - this.#last) / 1000;
    this.#last = now;
    this.#turns.frame(gap);
    const dark = board();
    if (dark !== this.#dark) {
      this.#dark = dark;
      this.#engraver!.surface = surfaceOf(dark);
    }
    this.#count++;
    let i = 0;
    for (const [p, waited] of this.#on) {
      const dt = waited + gap;
      if ((this.#count + i++) % this.#turns.every) {
        this.#on.set(p, dt);
        continue;
      }
      this.#on.set(p, 0);
      if (p.width && p.step(Math.min(dt, 0.12), dark)) this.#draw(p, dark);
    }
  };

  #draw(p: Picture, dark: boolean): void {
    const e = this.#engraver!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const [w, h] = [Math.round(p.width * dpr), Math.round(p.height * dpr)];
    const { pieces, at, px, turn, sec } = p.scene();
    e.begin(p.width, p.height, dpr, sec, true);
    e.thing(p.key, pieces, { at: [...at, 0], px, turn, ink: 1 });
    if (p.canvas.width !== w || p.canvas.height !== h) [p.canvas.width, p.canvas.height] = [w, h];
    const c = p.canvas.getContext('2d')!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, w, h);
    c.drawImage(this.#sheet, 0, this.#sheet.height - h, w, h, 0, 0, w, h);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    p.over(c, dark);
  }
}
let stage: Stage | undefined;
export const theStage = (): Stage => {
  stage ??= new Stage();
  return stage;
};
