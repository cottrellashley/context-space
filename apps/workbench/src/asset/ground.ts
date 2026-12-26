import type { Frame, Node, Stage, Standpoint } from '@hkp/engine';
import { make } from '../make.ts';
import { fitIn, groundFor, type Size, SMALLEST } from './fit.ts';

/** The reader can bring a thing down to this share of what fits before the camera holds against them. */
const LEAST = 0.4;
/** The reader is with the whole of it until it is this many times as tall as fits. */
const WHOLE = 1.1;
/** As good as fitted, and as good as in the middle, as a share of the height. */
const NEAR = { height: 0.02, place: 0.01 };

/**
 * Where the stage lies on the page, and how tall things are on it. The picture covers the whole of the screen, but its
 * middle is the middle of the room that the words leave, and all of a thing is shown when all of it is in that room.
 */
export class Ground {
  /** It takes up the room that the words leave, and is only there to be measured. */
  readonly room = make('div', { class: 'room' });
  readonly #view: HTMLElement;
  readonly #root: Node;
  #stage: Stage | undefined;
  #size: Size = { width: 0, height: 0 };
  #fit = 0;
  /** Where it lies, and how much fits on it, in one line for telling whether that has changed. */
  #lies = '';

  constructor(view: HTMLElement, root: Node) {
    this.#view = view;
    this.#root = root;
  }

  /** The stage is made on the ground once that has been laid. */
  set stage(stage: Stage) {
    this.#stage = stage;
  }

  /** How tall the whole of the asset is when all of it is in the room, in pixels. */
  get fit(): number {
    return this.#fit;
  }

  /** The same as a share of what would fit on the ground if there were no words. */
  get share(): number {
    const { clientWidth: width, clientHeight: height } = this.#view;
    return this.#fit / fitIn(this.#root.facts, { width, height });
  }

  /** The middle of the picture on the screen. */
  get middle(): { x: number; y: number } {
    const box = this.#view.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }

  /**
   * Lay it under a page. The words have to be on that page already, because they take their room first. Says whether it
   * lies otherwise than before.
   */
  lay(page: HTMLElement): boolean {
    const box = this.room.getBoundingClientRect();
    const whole = page.getBoundingClientRect();
    const room = {
      left: box.left - whole.left,
      top: box.top - whole.top,
      width: box.width,
      height: box.height,
    };
    const { left, top, width, height } = groundFor(room, whole);
    this.#size = { width: box.width, height: box.height };
    const fit = fitIn(this.#root.facts, room);
    const lies = `${left} ${top} ${width} ${height} ${fit}`;
    if (lies === this.#lies) return false;
    this.#lies = lies;
    this.#fit = fit;
    const { style } = this.#view;
    style.left = `${left}px`;
    style.top = `${top}px`;
    style.width = `${width}px`;
    style.height = `${height}px`;
    return true;
  }

  /** Lay it again, because the window or the words have another size. What was fitted to the room is fitted to it again. */
  relay(page: HTMLElement): void {
    const { camera } = this.#stage!;
    const { held } = this.reached;
    const snug = this.#snug;
    if (!this.lay(page)) return;
    const { clientWidth: width, clientHeight: height } = this.#view;
    camera.resize({ width, height });
    this.loosen(this.#fit);
    if (snug) this.go(held.path, undefined, 0);
    this.#stage!.wake();
  }

  /** Show a thing so tall, in pixels, or as tall as there is room for. It takes the time it needs if none is given. */
  go(path: string, px?: number, seconds?: number): void {
    const node = this.#stage!.world.find(path);
    if (!node) return;
    const tall = px ?? this.#fitOf(node);
    if (node === this.#root) this.loosen(tall);
    this.#stage!.go(path, { fill: tall / this.#unit(node), ...(seconds === undefined ? {} : { seconds }) });
  }

  /** Stand where an address says, but not so far off that there is nothing to be seen. */
  stand(at: Standpoint): void {
    const { camera } = this.#stage!;
    const across = Math.min(camera.screen.width, camera.screen.height);
    const size = Math.max(at.size, SMALLEST / across);
    this.loosen(size * across);
    camera.stand({ ...at, size });
    this.#stage!.wake();
  }

  /**
   * What the reader has come to, and where it is on the screen. That is what the camera holds, except that a part can take
   * up most of the whole that it is in. As long as all of the whole is in view it is the whole that they have come to.
   */
  get reached(): { readonly held: Node; readonly frame: Frame } {
    const { camera, world, now } = this.#stage!;
    const { held, frame } = camera;
    if (held === this.#root) return { held, frame };
    const whole = world.frameOf(this.#root, held, frame, now);
    return whole.px < this.#fit * WHOLE ? { held: this.#root, frame: whole } : { held, frame };
  }

  /** Whether the reader is closer to that than all of it has room for. */
  get close(): boolean {
    const { held, frame } = this.reached;
    return frame.px > this.#fitOf(held) * WHOLE;
  }

  /** Whether it is as tall as fits, and in the middle of its room. */
  get #snug(): boolean {
    const { held, frame } = this.reached;
    const { width, height } = this.#stage!.camera.screen;
    return (
      Math.abs(frame.px / this.#fitOf(held) - 1) < NEAR.height &&
      Math.hypot(frame.x - width / 2, frame.y - height / 2) < NEAR.place * frame.px
    );
  }

  /** Whether the reader is with the whole of the asset, as the page begins. */
  get fitted(): boolean {
    return this.reached.held === this.#root && this.#snug;
  }

  /** Where the reader stands, or nothing if it is where the page begins. */
  get standpoint(): Standpoint | undefined {
    return this.fitted ? undefined : this.#stage!.camera.standpoint;
  }

  /** Let the reader go so far out that the whole is only so tall, and always as far as is of some use. */
  loosen(px: number): void {
    const { camera } = this.#stage!;
    const least = Math.min(px, this.#fit * LEAST) * 0.98;
    camera.limits = { ...camera.limits, out: least / this.#unit(this.#root) };
  }

  #fitOf(node: Node): number {
    return node === this.#root ? this.#fit : fitIn(node.facts, this.#size);
  }

  /**
   * How tall a thing is, in pixels, when the stage is asked to fill itself with it. What it means by that is its own
   * affair, so it is tried, and the camera is put back before anything is drawn.
   */
  #unit(node: Node): number {
    const { camera, now } = this.#stage!;
    const before = camera.standpoint;
    camera.fly(node, now, { fill: 1, seconds: 0 });
    const { px } = camera.frame;
    camera.stand(before);
    return px;
  }
}
