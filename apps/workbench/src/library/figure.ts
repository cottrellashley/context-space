import {
  type Body,
  CanvasPen,
  drawBody,
  type Inks,
  type Library,
  type Now,
  rateOf,
  type Value,
  World,
} from '@hkp/engine';

/** Room round a drawing, in its own units, because a thing that is coming about may fall in or sail in from outside. */
const ROOM = { side: 0.34, top: 0.5, foot: 0.1 };
/** And for the width of a line, in pixels. */
const EDGE = 4;

/** What a drawing looked at while it was made. If only something else has changed since, it would be the same again. */
interface Looked {
  time: boolean;
  data: boolean;
}

/**
 * One small living drawing on a page that scrolls. It has a canvas of its own, so the page can be scrolled by the browser
 * and not by us, and it is drawn again only when it would look different.
 */
export class Figure {
  readonly id: string;
  readonly canvas: HTMLCanvasElement;
  readonly world: World;
  readonly #looked: Looked = { time: false, data: false };
  #pen: CanvasPen | undefined;
  #px = 0;
  #made: readonly Body[] = [];
  #beat = -1;
  #stale = true;
  /** Its drawing has been sent for and is not here yet. */
  #waiting = false;
  /** So that sixty drawings which all move a dozen times a second do not all move in the same picture. */
  readonly #offset: number;

  constructor(library: Library, id: string, offset: number) {
    this.id = id;
    this.world = new World({ library, root: id });
    this.#offset = offset;
    this.canvas = document.createElement('canvas');
    this.canvas.width = 0;
    this.canvas.height = 0;
    this.canvas.setAttribute('aria-hidden', 'true');
  }

  /** How many pixels there are to a unit of the drawing. */
  get px(): number {
    return this.#px;
  }

  set px(px: number) {
    if (px === this.#px) return;
    this.#px = px;
    this.#stale = true;
  }

  /** Where the middle of the drawing is on its canvas, in CSS pixels, and how large the canvas is. */
  get sheet(): { x: number; y: number; width: number; height: number } {
    const [left, right, top, bottom] = this.world.root.facts.bounds ?? [-0.5, 0.5, -0.5, 0.5];
    const px = this.#px;
    return {
      x: Math.ceil((ROOM.side - left) * px) + EDGE,
      y: Math.ceil((ROOM.top - top) * px) + EDGE,
      width: Math.ceil((right - left + 2 * ROOM.side) * px) + 2 * EDGE,
      height: Math.ceil((bottom - top + ROOM.top + ROOM.foot) * px) + 2 * EDGE,
    };
  }

  /** How much of it there was when it was last drawn. */
  get presence(): number {
    return this.#made[0]?.view.presence ?? 0;
  }

  /** The surface is another one, or the type has come. */
  spoil(): void {
    this.#stale = true;
  }

  /** Something that was sent for has come. It may be this drawing, or data that this drawing asked for. */
  heed(): void {
    if (this.#waiting || this.#looked.data) this.#stale = true;
  }

  /** Its canvas is given back while it is far off the screen, because a phone has only so much room for them. */
  rest(): void {
    if (this.canvas.width === 0) return;
    this.canvas.width = 0;
    this.canvas.height = 0;
    this.#pen = undefined;
    this.#stale = true;
  }

  /** Whether it moves by itself at this moment. */
  moves(): boolean {
    return this.#made.some((body) => rateOf(body.form, body.frame.px) > 0);
  }

  /** Let what it does by itself go on, as a pendulum does. */
  tick(seconds: number, now: Now, still: boolean): void {
    this.world.tick(seconds, now, still);
  }

  /** What is to be seen of it now, or nothing if it would look as it does already. */
  look(now: Now, still: boolean): readonly Body[] | undefined {
    // until the page has been set it has no size
    if (this.#px === 0) return undefined;
    const { x, y, width, height } = this.sheet;
    const frame = { x, y, px: this.#px, turn: 0 };
    const bodies = this.world.survey(this.world.root, frame, { width, height }, now);
    if (this.#stale) return bodies;
    const rate = still ? 0 : Math.max(0, ...bodies.map((body) => rateOf(body.form, body.frame.px)));
    if (Math.floor(now.seconds * rate + this.#offset) !== this.#beat && rate > 0) return bodies;
    const same =
      bodies.length === this.#made.length && bodies.every((body, i) => this.#same(body, this.#made[i]!));
    return same ? undefined : bodies;
  }

  print(bodies: readonly Body[], now: Now, inks: Inks, dpr: number, still: boolean): void {
    const { width, height } = this.sheet;
    const wide = Math.ceil(width * dpr);
    const high = Math.ceil(height * dpr);
    const { canvas } = this;
    if (canvas.width !== wide || canvas.height !== high || !this.#pen || this.#pen.dpr !== dpr) {
      canvas.width = wide;
      canvas.height = high;
      canvas.style.width = `${wide / dpr}px`;
      canvas.style.height = `${high / dpr}px`;
      this.#pen = new CanvasPen(canvas.getContext('2d')!, inks, dpr);
    } else {
      this.#pen.canvas.setTransform(1, 0, 0, 1, 0, 0);
      this.#pen.canvas.clearRect(0, 0, wide, high);
    }
    this.#pen.inks = inks;
    this.#looked.time = false;
    this.#looked.data = false;
    for (const body of bodies) drawBody(this.#pen, { ...body, view: watched(body.view, this.#looked) });
    const rate = still ? 0 : Math.max(0, ...bodies.map((body) => rateOf(body.form, body.frame.px)));
    this.#beat = Math.floor(now.seconds * rate + this.#offset);
    this.#made = bodies;
    this.#stale = false;
    this.#waiting = bodies.some((body) => !body.form);
  }

  #same(a: Body, b: Body): boolean {
    const [p, q] = [a.view, b.view];
    return (
      a.node === b.node &&
      a.form === b.form &&
      a.strength === b.strength &&
      a.frame.x === b.frame.x &&
      a.frame.y === b.frame.y &&
      a.frame.px === b.frame.px &&
      a.frame.turn === b.frame.turn &&
      p.presence === q.presence &&
      p.open === q.open &&
      p.complexity === q.complexity &&
      p.hand === q.hand &&
      ((!this.#looked.time && !this.#looked.data) ||
        (p.ago === q.ago && p.span[0] === q.span[0] && p.span[1] === q.span[1])) &&
      alike(p.now, q.now)
    );
  }
}

/** The same view, which notes whether the drawing asks it for the moment itself or for data that goes by the moment. */
function watched(view: Body['view'], looked: Looked): Body['view'] {
  const see = <T>(what: keyof Looked, value: T): PropertyDescriptor => ({
    enumerable: true,
    get: () => {
      looked[what] = true;
      return value;
    },
  });
  return Object.defineProperties(
    { ...view },
    { ago: see('time', view.ago), span: see('time', view.span), data: see('data', view.data) },
  );
}

function alike(a: Body['view']['now'], b: Body['view']['now']): boolean {
  return Object.keys(a).every((name) => {
    const p = a[name] as Value | undefined;
    const q = b[name] as Value | undefined;
    if (p === q) return true;
    if (typeof p === 'number' || typeof q === 'number' || p === undefined || q === undefined) return false;
    return p.length === q.length && p.every((value, i) => value === q[i]);
  });
}
