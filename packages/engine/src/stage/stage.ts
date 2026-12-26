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
  /** It has been started and not stopped since, so it can draw. */
  ready: boolean;
  /** It has made a mistake, and that has been said. */
  failed: boolean;
}

/** Take a canvas away, and give back what it holds now. A phone allows only so much, and is slow to notice for itself. */
function discard(canvas: HTMLCanvasElement, context: Sheet['context']): void {
  if (context && 'getExtension' in context) context.getExtension('WEBGL_lose_context')?.loseContext();
  canvas.remove();
  canvas.width = canvas.height = 0;
}

/** After this long a wait, in seconds, what is on its way goes on from where it was and does not leap ahead. */
const LEAP = 0.1;
/** The browser gives the next picture within about this many seconds of being asked. A longer wait is left to a timer. */
const SOON = 0.014;
/** So many seconds that whatever is on its way has arrived. */
const FAR_ENOUGH = 1e3;
/** So many pictures of the browser's go by, with a hand on the stage and nothing new to draw, before it rests. */
const IDLE = 12;
/** So many go by with nothing moving before a picture is drawn in no hurry again, as sharp as it can be. */
const PAUSE = 6;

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
  /** The picture that has been asked of the browser, or the timer that will ask for it. */
  #frame = 0;
  #pause = 0;
  /** When the loop last came round, in milliseconds. 0 when it is at rest. */
  #last = 0;
  /** Seconds that have passed since the last picture and have moved nothing yet. */
  #owed = 0;
  #idle = 0;
  /** More than 0 while the picture moves, and for some pictures after that. */
  #hurry = 0;
  /** The last time round a picture was drawn that moved. */
  #hurried = false;
  /** Where the pointer was in the last picture. */
  #was: Point | undefined;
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
    if (getComputedStyle(host).position === 'static') {
      const { position } = host.style;
      host.style.position = 'relative';
      this.#ends.push(() => {
        host.style.position = position;
      });
    }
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

  get touched(): boolean {
    return this.#touched;
  }

  /** The reader has a hand on it, so the next pictures should be quick ones. */
  set touched(is: boolean) {
    this.#touched = is;
    this.camera.touched = is;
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
    this.#rule();
    const picture = this.#draw(0, false);
    if (this.#stale) this.#ask();
    return picture;
  }

  end(): void {
    if (this.#gone) return;
    this.#gone = true;
    this.#sleep();
    for (const sheet of this.#sheets) {
      const { canvas, context } = sheet;
      this.#stop(sheet);
      if (canvas) discard(canvas, context);
    }
    for (const end of this.#ends) end();
    this.#listeners.clear();
  }

  /** Ask the browser for a picture, at once or after some seconds. */
  #ask(wait = 0): void {
    if (this.#frame || this.#gone || !this.#seen) return;
    clearTimeout(this.#pause);
    this.#pause = 0;
    // what is set going from rest has been going for half a picture by the time the first one is drawn
    if (this.#last === 0) this.#last = performance.now() - 8;
    if (wait > SOON) this.#pause = window.setTimeout(() => this.#ask(), (wait - SOON) * 1000);
    else this.#frame = requestAnimationFrame((time) => this.#turn(time));
  }

  /** Nothing is wanted any more until something wakes it. */
  #sleep(): void {
    cancelAnimationFrame(this.#frame);
    clearTimeout(this.#pause);
    this.#frame = this.#pause = this.#last = this.#owed = this.#idle = this.#hurry = 0;
    this.#hurried = false;
  }

  #turn(time: number): void {
    this.#frame = 0;
    if (this.#gone) return;
    const { clock, camera, world } = this;
    // some time has gone by, whatever the browser says: a picture without any is one that was asked for by itself
    const gap = Math.max(1, time - this.#last) / 1000;
    this.#last = time;
    if (this.#hurried) this.#governor.heed(gap);
    this.#hurried = false;
    const going = clock.moving || camera.moving;
    if (going || (this.#touched && this.#hasMoved())) this.#hurry = PAUSE;
    else if (this.#hurry > 0) {
      this.#hurry = this.#touched ? this.#hurry - 1 : 0;
      if (this.#hurry === 0) this.#stale = true;
    }
    // when only the drawings move by themselves, there is no need for more pictures than they ask for
    const every = 1 / this.#rate();
    // what is drawn seldom has a long time coming to it, and is given all of it
    this.#owed = Math.min(this.#owed + gap, Math.max(LEAP, Number.isFinite(every) ? every * 1.5 : 0));
    if (!going && !this.#stale && this.#owed < every - 0.004) {
      // a hand that is on the stage is about to move, and one that has not moved for a while is resting there
      if (this.#touched && this.#idle++ < IDLE) this.#ask();
      else if (Number.isFinite(every)) this.#ask(every - this.#owed);
      else this.#sleep();
      return;
    }
    const dt = this.#owed;
    this.#owed = this.#idle = 0;
    const carried = world.tick(dt, this.now, this.still);
    const ticked = clock.tick(Math.min(dt, LEAP), time);
    // for a reader who wants it still, what has to go back to its place is there at once
    const on = camera.tick(this.still ? FAR_ENOUGH : Math.min(dt, LEAP), this.now) || ticked || carried;
    if (!this.still) this.#seconds += dt;
    // what is on its way has to be drawn again, and once more when it has arrived, because then there is no hurry
    this.#stale = on || going;
    this.#hurried = this.#hurry > 0;
    // a slow device is given fewer pixels while things move, and has all of them for a picture that is looked at
    this.#rule(this.#hurried ? this.#governor.quality : 1);
    try {
      this.#draw(dt, this.#hurried);
    } finally {
      // whoever listens to the pictures may have made a mistake, and that is no reason to stop
      const rate = this.#rate();
      if (this.#stale || this.#touched || camera.moving) this.#ask();
      else if (rate > 0) this.#ask(1 / rate);
      else this.#sleep();
    }
  }

  /** Whether the time, the place or the reader's finger is another than in the last picture. */
  #hasMoved(): boolean {
    const [is, was] = [this.pointer, this.#was];
    if (is && was && (is.x !== was.x || is.y !== was.y)) return true;
    return this.clock.ago !== this.#before || this.camera.hasMoved;
  }

  /** How many pictures a second are wanted by what moves of its own accord. */
  #rate(): number {
    if (this.still) return 0;
    let rate = 0;
    for (const { layer } of this.#sheets) rate = Math.max(rate, layer.rate ?? 0);
    for (const { form, frame } of this.#bodies) rate = Math.max(rate, rateOf(form, frame.px));
    return Math.min(rate, 60);
  }

  #draw(dt: number, hurried: boolean): Picture {
    const { camera, world, clock } = this;
    const { held, frame, screen } = camera;
    clock.lean(leanings(world, held, frame, screen, clock.ago, clock.outer, this.#seconds));
    const { now } = this;
    const bodies = world.survey(held, frame, screen, now);
    camera.follow(bodies, now);
    camera.hold(bodies, now);
    this.#bodies = bodies;
    const { pace } = now;
    const chosen = this.#ties && bodies.find((b) => b.path === this.#chosen);
    const scene: Scene = {
      bodies,
      screen,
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
    this.#was = this.pointer;
    const ready = this.#sheets.filter((sheet) => sheet.ready);
    const boxes = ready.flatMap((sheet) => this.#try(sheet, () => sheet.layer.place?.(scene)) ?? []);
    const picture: Picture = { ...scene, boxes };
    let more = false;
    for (const sheet of ready) {
      const draw = sheet.layer.draw as (c: unknown, p: Picture) => boolean;
      if (this.#try(sheet, () => draw.call(sheet.layer, sheet.context, picture))) more = true;
    }
    for (const listener of this.#listeners) listener(picture);
    if (more) this.#stale = true;
    return picture;
  }

  /** A mistake in one layer is said once, and is no reason for the others to go without. */
  #try<T>(sheet: Sheet, act: () => T): T | undefined {
    try {
      return act();
    } catch (error) {
      if (!sheet.failed) console.error(`The layer ${sheet.layer.name} has a mistake in it.`, error);
      sheet.failed = true;
      return undefined;
    }
  }

  #stop(sheet: Sheet): void {
    if (sheet.ready) sheet.layer.stop?.();
    sheet.ready = false;
    sheet.context = undefined;
  }

  // --------------------------------------------------------------------------------------------------------- setting up

  #lay(layer: AnyLayer): void {
    if (layer.kind === 'none') {
      layer.start?.(undefined, this.host);
      this.#sheets.push({ layer, canvas: undefined, context: undefined, ready: true, failed: false });
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    canvas.dataset.layer = layer.name;
    canvas.style.cssText =
      'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none';
    this.host.append(canvas);
    const sheet: Sheet = { layer, canvas, context: undefined, ready: false, failed: false };
    const begin = (): void => {
      const context = canvas.getContext(layer.kind) as CanvasRenderingContext2D & WebGL2RenderingContext;
      // a device without WebGL goes without that layer, and the rest of the picture stands
      if (!context) return;
      sheet.context = context;
      layer.start?.(context, this.host);
      sheet.ready = true;
    };
    begin();
    // A phone that needs the memory takes it, and gives it back later with nothing in it. A WebGL context comes back
    // only if somebody says that it is wanted, and a 2D one only if nobody says anything.
    const kind = layer.kind === 'webgl2' ? 'webglcontext' : 'context';
    const lost = (event: Event): void => {
      if (layer.kind === 'webgl2') event.preventDefault();
      this.#stop(sheet);
    };
    const found = (): void => {
      begin();
      this.wake();
    };
    canvas.addEventListener(`${kind}lost`, lost);
    canvas.addEventListener(`${kind}restored`, found);
    this.#ends.push(() => {
      canvas.removeEventListener(`${kind}lost`, lost);
      canvas.removeEventListener(`${kind}restored`, found);
    });
    this.#sheets.push(sheet);
  }

  #measure(): Extent {
    return { width: Math.max(1, this.host.clientWidth), height: Math.max(1, this.host.clientHeight) };
  }

  /** Make the camera and the canvases as large as the host. Says whether any of them has changed. */
  #fit(): boolean {
    // a host that is hidden has no size, and the reader's place is kept for when it is shown again
    if (this.host.clientWidth === 0 || this.host.clientHeight === 0) return false;
    let changed = false;
    const screen = this.#measure();
    if (screen.width !== this.camera.screen.width || screen.height !== this.camera.screen.height) {
      this.camera.resize(screen);
      changed = true;
    }
    return this.#rule() || changed;
  }

  /** Give the canvases as many pixels as they should have. Says whether any of them has changed, and so is empty now. */
  #rule(quality = 1): boolean {
    const { width, height } = this.camera.screen;
    this.#dpr = Math.min(devicePixelRatio || 1, this.#sharpness) * quality;
    const [across, down] = [Math.round(width * this.#dpr), Math.round(height * this.#dpr)];
    let changed = false;
    for (const { canvas } of this.#sheets) {
      if (!canvas || (canvas.width === across && canvas.height === down)) continue;
      canvas.width = across;
      canvas.height = down;
      changed = true;
    }
    return changed;
  }

  /**
   * Draw at once if anything has another size, because a canvas that has been given a new size is empty. Such changes come
   * many on end, as when the bar of a phone's browser slides away, so this is a quick picture, and a good one follows it.
   */
  #refit(): void {
    if (!this.#fit()) return;
    this.#draw(0, true);
    this.wake();
  }

  #watch(): void {
    const refit = new ResizeObserver(() => this.#refit());
    refit.observe(this.host);
    // the page can be carried to a screen with other pixels, or made larger, and stay the same size to itself
    let density: MediaQueryList | undefined;
    const dense = (): void => {
      density?.removeEventListener('change', dense);
      density = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
      density.addEventListener('change', dense);
      this.#refit();
    };
    dense();
    // several sightings can come at once, and the last is the one that holds
    const sight = new IntersectionObserver((entries) => {
      this.#seen = entries.at(-1)?.isIntersecting ?? true;
      if (this.#seen) this.wake();
      else this.#sleep();
    });
    sight.observe(this.host);
    const recolour = (): void => {
      const inks = readInks(this.host);
      // the page has other reasons to change its classes, and to ink everything again is a good deal of work
      if (JSON.stringify(inks) === JSON.stringify(this.#inks)) return;
      this.#inks = inks;
      this.wake();
    };
    const root = new MutationObserver(recolour);
    root.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-surface', 'data-theme', 'class'],
    });
    const scheme = matchMedia('(prefers-color-scheme: dark)');
    const wake = (): void => this.wake();
    // a picture that was asked for just before the page was put away may never have come
    const back = (): void => {
      if (document.hidden) return;
      this.#sleep();
      this.wake();
    };
    document.addEventListener('visibilitychange', back);
    scheme.addEventListener('change', recolour);
    this.#quiet.addEventListener('change', wake);
    document.fonts?.addEventListener('loadingdone', wake);
    this.#ends.push(
      () => refit.disconnect(),
      () => density?.removeEventListener('change', dense),
      () => sight.disconnect(),
      () => root.disconnect(),
      () => document.removeEventListener('visibilitychange', back),
      () => scheme.removeEventListener('change', recolour),
      () => this.#quiet.removeEventListener('change', wake),
      () => document.fonts?.removeEventListener('loadingdone', wake),
      onArrival(wake),
      this.clock.onMove(wake),
    );
  }
}
