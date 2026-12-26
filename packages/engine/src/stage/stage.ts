import { rateOf } from '../asset/evaluate.ts';
import { onArrival } from '../data/supply.ts';
import { type Inks, readInks } from '../draw/inks.ts';
import { Camera } from '../space/camera.ts';
import type { Ago } from '../time/ago.ts';
import type { Clock } from '../time/clock.ts';
import { leanings } from '../world/near.ts';
import { type Body, bodyAt, type Extent, type Now, type World } from '../world/world.ts';
import { Governor } from './governor.ts';
import type { AnyLayer, Picture, Point, Scene, Tie } from './layer.ts';

interface Sheet {
  readonly layer: AnyLayer;
  readonly canvas: HTMLCanvasElement | undefined;
  context: CanvasRenderingContext2D | WebGL2RenderingContext | undefined;
}

export interface StageOptions {
  /** The element the picture fills. It has to have a size of its own. */
  readonly host: HTMLElement;
  readonly world: World;
  readonly clock: Clock;
  readonly layers: readonly AnyLayer[];
  /** How much of the shorter side the first thing fills to begin with. */
  readonly fill?: number;
  /** The most pixels to a CSS pixel. More than 3 cannot be seen and costs a good deal. */
  readonly sharpness?: number;
  /** What the chosen thing has to do with the others on the screen. The engine does not know. The page does. */
  readonly ties?: (chosen: Body, bodies: readonly Body[]) => readonly Tie[];
}

/**
 * Where a world is shown. The stage holds the clock and the camera, lays the layers over each other, and draws only
 * when there is something new to see: a page at rest costs nothing.
 *
 * One stage can last from page to page, which is what lets a picture go on through a change of page.
 */
export class Stage {
  readonly host: HTMLElement;
  readonly world: World;
  readonly clock: Clock;
  readonly camera: Camera;
  readonly #sheets: Sheet[] = [];
  readonly #governor = new Governor();
  readonly #listeners = new Set<(picture: Picture) => void>();
  readonly #ends: (() => void)[] = [];
  readonly #quiet: MediaQueryList;
  readonly #sharpness: number;
  readonly #ties: StageOptions['ties'];
  #inks: Inks;
  #dpr = 1;
  #bodies: readonly Body[] = [];
  #chosen: string | undefined;
  #pointed: string | undefined;
  /** Where the pointer is. It wakes nothing: whatever follows the pointer moves by itself, and will see. */
  pointer: Point | undefined;
  #before: Ago;
  #seconds = 0;
  #frame = 0;
  #last = 0;
  #seen = true;
  #stale = true;
  #touched = false;
  #gone = false;

  constructor(options: StageOptions) {
    const { host } = options;
    this.host = host;
    this.world = options.world;
    this.clock = options.clock;
    this.#sharpness = options.sharpness ?? 3;
    this.#ties = options.ties;
    this.#before = options.clock.ago;
    this.#inks = readInks(host);
    this.#quiet = matchMedia('(prefers-reduced-motion: reduce)');
    this.camera = new Camera(
      this.world,
      this.#measure(),
      options.fill === undefined ? {} : { fill: options.fill },
    );
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    for (const layer of options.layers) this.#lay(layer);
    this.#fit();
    this.#watch();
    this.wake();
  }

  // ------------------------------------------------------------------------------------------------- what is on it now

  /** What is on the screen, from the back to the front, as it was last drawn. */
  get bodies(): readonly Body[] {
    return this.#bodies;
  }

  get inks(): Inks {
    return this.#inks;
  }

  /** The reader has asked for less motion. */
  get still(): boolean {
    return this.#quiet.matches;
  }

  get now(): Now {
    return { ago: this.clock.ago, span: this.clock.span, pace: this.clock.pace, seconds: this.#seconds };
  }

  get chosen(): string | undefined {
    return this.#chosen;
  }

  set chosen(path: string | undefined) {
    if (path === this.#chosen) return;
    this.#chosen = path;
    this.wake();
  }

  get pointed(): string | undefined {
    return this.#pointed;
  }

  set pointed(path: string | undefined) {
    if (path === this.#pointed) return;
    this.#pointed = path;
    this.wake();
  }

  /** What is under a point of the host. */
  at(x: number, y: number): Body | undefined {
    return bodyAt(this.#bodies, x, y);
  }

  /** Be told of every picture as it is drawn, to keep words and controls beside it in step. */
  onPicture(listener: (picture: Picture) => void): () => void {
    this.#listeners.add(listener);
    this.wake();
    return () => this.#listeners.delete(listener);
  }

  // -------------------------------------------------------------------------------------------------- keeping it going

  /** Something has changed. Draw as soon as the screen is ready for it. */
  wake(): void {
    this.#stale = true;
    this.#ask();
  }

  /** The reader has a hand on it, so the next pictures should be quick ones. */
  set touched(is: boolean) {
    this.#touched = is;
    this.wake();
  }

  /** Go to a thing: fly there, or be there at once for a reader who has asked for less motion. */
  go(path: string, options: { fill?: number; seconds?: number } = {}): boolean {
    const node = this.world.find(path);
    if (!node) return false;
    this.camera.fly(node, this.now, this.still ? { ...options, seconds: 0 } : options);
    this.wake();
    return true;
  }

  /** Draw this moment at once and as well as it can be drawn, with the reader's own clock at a given second. */
  shot(seconds = this.#seconds): Picture {
    this.#seconds = seconds;
    return this.#draw(0, false);
  }

  end(): void {
    if (this.#gone) return;
    this.#gone = true;
    cancelAnimationFrame(this.#frame);
    for (const end of this.#ends) end();
    for (const sheet of this.#sheets) {
      sheet.layer.stop?.();
      sheet.canvas?.remove();
    }
    this.#listeners.clear();
  }

  #ask(): void {
    if (this.#frame || this.#gone || !this.#seen) return;
    this.#frame = requestAnimationFrame((time) => this.#turn(time));
  }

  #turn(time: number): void {
    this.#frame = 0;
    if (this.#gone) return;
    const gap = this.#last ? (time - this.#last) / 1000 : 0;
    const dt = Math.min(gap, 0.1);
    const { clock, camera, world } = this;
    const moving = clock.moving || camera.moving || this.#touched;
    // when only the drawings move by themselves, there is no need for more pictures than they ask for
    const rate = this.still ? 0 : this.#rate();
    if (!moving && !this.#stale && gap < 1 / rate - 0.004) {
      this.#ask();
      return;
    }
    this.#last = time;
    const carried = world.tick(dt, this.now, this.still);
    const on = [clock.tick(dt), camera.tick(dt), carried].some(Boolean);
    if (!this.still) this.#seconds += dt;
    this.#stale = false;
    if (moving && this.#governor.heed(gap)) this.#fit();
    this.#draw(dt, moving);
    // what is still on its way has to be drawn again, whatever the drawings themselves ask for
    if (on || this.#touched) this.#stale = true;
    if (this.#stale || (!this.still && this.#rate() > 0)) this.#ask();
    else this.#last = 0;
  }

  /** How many pictures a second are wanted by what moves of its own accord. */
  #rate(): number {
    let rate = 0;
    for (const { layer } of this.#sheets) rate = Math.max(rate, layer.rate ?? 0);
    for (const { form, frame } of this.#bodies)
      if (frame.px > 6) rate = Math.max(rate, rateOf(form, frame.px));
    return Math.min(rate, 60);
  }

  #draw(dt: number, hurried: boolean): Picture {
    const { camera, world, clock } = this;
    const look = (): { now: Now; bodies: readonly Body[] } => {
      clock.lean(leanings(world, camera.held, camera.frame, camera.screen, clock.ago, clock.outer));
      const { now } = this;
      return { now, bodies: world.survey(camera.held, camera.frame, camera.screen, now) };
    };
    let { now, bodies } = look();
    camera.follow(bodies, now);
    if (camera.hold(bodies)) ({ now, bodies } = look());
    this.#bodies = bodies;
    const { pace } = now;
    const chosen = this.#ties && bodies.find((b) => b.path === this.#chosen);
    const scene: Scene = {
      bodies,
      screen: camera.screen,
      dpr: this.#dpr,
      now,
      camera,
      travel: { ...camera.takeMoved(), steps: pace.stepAt(now.ago) - pace.stepAt(this.#before) },
      inks: this.#inks,
      chosen: this.#chosen,
      pointed: this.#pointed,
      pointer: this.pointer,
      ties: chosen ? this.#ties(chosen, bodies) : [],
      dt,
      still: this.still,
      hurried,
    };
    this.#before = now.ago;
    const boxes = this.#sheets.flatMap(({ layer }) => layer.place?.(scene) ?? []);
    const picture: Picture = { ...scene, boxes };
    let more = false;
    for (const { layer, context } of this.#sheets) {
      if (layer.kind !== 'none' && !context) continue;
      if ((layer.draw as (c: unknown, p: Picture) => boolean)(context, picture)) more = true;
    }
    for (const listener of this.#listeners) listener(picture);
    if (more) this.#stale = true;
    return picture;
  }

  // --------------------------------------------------------------------------------------------------------- setting up

  #lay(layer: AnyLayer): void {
    if (layer.kind === 'none') {
      layer.start?.(undefined, this.host);
      this.#sheets.push({ layer, canvas: undefined, context: undefined });
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.dataset.layer = layer.name;
    canvas.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
    this.host.append(canvas);
    const sheet: Sheet = { layer, canvas, context: undefined };
    const begin = (): void => {
      const context = canvas.getContext(layer.kind) as CanvasRenderingContext2D & WebGL2RenderingContext;
      // a device without WebGL goes without that layer, and the rest of the picture stands
      sheet.context = context ?? undefined;
      if (context) layer.start?.(context, this.host);
    };
    begin();
    if (layer.kind === 'webgl2') {
      canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        sheet.context = undefined;
        layer.stop?.();
      });
      canvas.addEventListener('webglcontextrestored', () => {
        begin();
        this.wake();
      });
    }
    this.#sheets.push(sheet);
  }

  #measure(): Extent {
    return { width: Math.max(1, this.host.clientWidth), height: Math.max(1, this.host.clientHeight) };
  }

  #fit(): void {
    const screen = this.#measure();
    if (screen.width !== this.camera.screen.width || screen.height !== this.camera.screen.height) {
      this.camera.resize(screen);
    }
    this.#dpr = Math.min(devicePixelRatio || 1, this.#sharpness) * this.#governor.quality;
    for (const { canvas } of this.#sheets) {
      if (!canvas) continue;
      const width = Math.round(screen.width * this.#dpr);
      const height = Math.round(screen.height * this.#dpr);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
    }
  }

  #watch(): void {
    const refit = new ResizeObserver(() => {
      this.#fit();
      // drawn at once, because a canvas that has been given a new size is empty
      this.#draw(0, false);
      this.wake();
    });
    refit.observe(this.host);
    const sight = new IntersectionObserver(([entry]) => {
      this.#seen = entry?.isIntersecting ?? true;
      this.#last = 0;
      if (this.#seen) this.wake();
    });
    sight.observe(this.host);
    const recolour = (): void => {
      this.#inks = readInks(this.host);
      this.wake();
    };
    const root = new MutationObserver(recolour);
    root.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-surface', 'data-theme', 'class'],
    });
    const scheme = matchMedia('(prefers-color-scheme: dark)');
    const wake = (): void => this.wake();
    scheme.addEventListener('change', recolour);
    this.#quiet.addEventListener('change', wake);
    document.fonts?.addEventListener('loadingdone', wake);
    this.#ends.push(
      () => refit.disconnect(),
      () => sight.disconnect(),
      () => root.disconnect(),
      () => scheme.removeEventListener('change', recolour),
      () => this.#quiet.removeEventListener('change', wake),
      () => document.fonts?.removeEventListener('loadingdone', wake),
      onArrival(wake),
    );
  }
}
