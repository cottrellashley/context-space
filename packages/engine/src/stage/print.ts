import { CanvasPen } from '../draw/canvas-pen.ts';
import { drawBody } from '../draw/draw-body.ts';
import type { Frame } from '../space/placement.ts';
import type { Body, Extent } from '../world/world.ts';
import type { Picture } from './layer.ts';
import { Looked } from './looked.ts';

/** How far over its bounds a drawing can go: the width of a line in pixels, and what the rules let pass as a share. */
const OVER = 3;
const SPILL = 0.02;
/** While it comes about a thing can be further out than that, in units of its own: it may fall from above or sail in. */
const ABOVE = 1;
const BESIDE = 0.5;
/** What is larger than the screen is inked this far beyond it on every side, so that it can be carried along. In pixels. */
const ROUND = 64;

/** How far something goes from the middle of a thing, in pixels of the screen. */
interface Edges {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/** What of a thing has to be on its print: all of it, or what is on the screen and round it if it is larger than that. */
export interface Reach extends Edges {
  /** Where it was cut off, and without end on the sides on which it was not. */
  readonly cut: Edges;
  readonly isCut: boolean;
  /** Whether any of it is on the screen. What is only beside it may be there in the next picture. */
  readonly isOn: boolean;
}

const FAR = Number.POSITIVE_INFINITY;

export function reachOf({ facts, frame, view }: Body, screen: Extent): Reach {
  const { x, y, px, turn } = frame;
  const [l, r, t, b] = facts.bounds ?? [-0.5, 0.5, -0.5, 0.5];
  const isComing = view.presence < 1;
  // half its width and half its height, and where the middle of them is
  const w = (r - l) / 2 + (isComing ? BESIDE : 0);
  const h = (b - t) / 2 + (isComing ? (ABOVE + BESIDE) / 2 : 0);
  const [u, v] = [(l + r) / 2, (t + b) / 2 + (isComing ? (BESIDE - ABOVE) / 2 : 0)];
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  const [mx, my] = [(u * cos - v * sin) * px, (u * sin + v * cos) * px];
  const over = OVER + SPILL * px;
  const wide = (w * Math.abs(cos) + h * Math.abs(sin)) * px + over;
  const tall = (w * Math.abs(sin) + h * Math.abs(cos)) * px + over;
  const [left, right, top, bottom] = [mx - wide, mx + wide, my - tall, my + tall];

  const isWide = 2 * wide > screen.width + 2 * ROUND;
  const isTall = 2 * tall > screen.height + 2 * ROUND;
  const cut = {
    left: isWide && left < -x - ROUND ? -x - ROUND : -FAR,
    right: isWide && right > screen.width - x + ROUND ? screen.width - x + ROUND : FAR,
    top: isTall && top < -y - ROUND ? -y - ROUND : -FAR,
    bottom: isTall && bottom > screen.height - y + ROUND ? screen.height - y + ROUND : FAR,
  };
  return {
    left: Math.max(left, cut.left),
    right: Math.min(right, cut.right),
    top: Math.max(top, cut.top),
    bottom: Math.min(bottom, cut.bottom),
    cut,
    isCut: Object.values(cut).some(Number.isFinite),
    isOn: x + right > 0 && x + left < screen.width && y + bottom > 0 && y + top < screen.height,
  };
}

/** How large a print of that would be, in pixels of the device. */
export const sizeOf = ({ left, right, top, bottom }: Reach, dpr: number): number =>
  Math.max(0, right - left) * Math.max(0, bottom - top) * dpr * dpr;

/**
 * Where something is put on the canvas: on whole pixels, where its lines stay as sharp as they were made. On a screen of
 * large pixels a thing that glides along would be seen to go in steps, so there it comes to a whole one when it rests.
 */
export const pixelOf = (at: number, { dpr, hurried }: Picture): number =>
  dpr >= 2 || !hurried ? Math.round(at * dpr) : at * dpr;

/** Where a print is on its canvas, all of it in whole pixels of the device. */
interface Place {
  readonly context: CanvasRenderingContext2D;
  readonly dpr: number;
  /** How much of the canvas is used, and where the middle of the thing is on it. */
  readonly width: number;
  readonly height: number;
  readonly x: number;
  readonly y: number;
  readonly reach: Reach;
}

/**
 * What is known of how a thing was last drawn. It can have been inked on a canvas of its own, which is the print and can be
 * shown again and again, or straight on the page.
 */
export class Print {
  /** The body as it was then, and what its drawing looked at. Nothing, if it has never been drawn. */
  of: Body | undefined;
  looked = new Looked();
  /** When that was, and when the thing was last on the screen, counted in pictures. */
  made = 0;
  shown = 0;
  /** The body as it was in the last picture. */
  last: Body | undefined;
  /** For about how many pictures on end it has been another drawing in each. */
  restless = 0;
  /** How long the print took to make, in milliseconds, with all that a browser puts off until a canvas is used. */
  took = 0;
  #place: Place | undefined;

  /** Whether there is no print, because the thing was drawn straight on the page. */
  get isBare(): boolean {
    return this.#place === undefined;
  }

  /** What it takes of the memory of the device, in pixels. */
  get pixels(): number {
    const canvas = this.#place?.context.canvas;
    return canvas ? canvas.width * canvas.height : 0;
  }

  /** Make the print. Says how many milliseconds of that were spent on drawing. */
  make(body: Body, reach: Reach, { dpr, inks }: Picture, on: CanvasRenderingContext2D): number {
    const began = performance.now();
    // the middle is on a whole pixel, so that a line comes out as sharp here as it would on the page
    const [x, y] = [Math.ceil(-reach.left * dpr), Math.ceil(-reach.top * dpr)];
    const [width, height] = [x + Math.ceil(reach.right * dpr), y + Math.ceil(reach.bottom * dpr)];
    const context = this.#blank(width, height, reach.isCut);
    this.#place = { context, dpr, width, height, x, y, reach };
    const start = performance.now();
    let spent = 0;
    try {
      const { px, turn } = body.frame;
      const pen = new CanvasPen(context, inks, dpr);
      drawBody(pen, { ...this.#note(body), strength: 1 }, { x: x / dpr, y: y / dpr, px, turn });
      spent = performance.now() - start;
      // The browser puts off all this work until the canvas is used. Used here, it is done now, and its time counts.
      on.drawImage(context.canvas, 0, 0, 1, 1, 0, 0, 1, 1);
    } finally {
      this.took = performance.now() - began;
    }
    return spent;
  }

  /** Draw the thing straight on the page instead. `isSame` says that it comes out as it did the last time. */
  pass(pen: CanvasPen, body: Body, frame: Frame, isSame: boolean): void {
    this.#free();
    const isNoted = isSame && this.of?.view.px === body.view.px;
    drawBody(pen, isNoted ? body : this.#note(body), frame);
  }

  /** Whether it was made as large and as sharp, and turned as far, as a body is now. */
  isExact({ frame }: Body, dpr: number): boolean {
    const was = this.of?.frame;
    return was?.px === frame.px && was.turn === frame.turn && this.#place?.dpr === dpr;
  }

  /** How many times larger the thing is now than when this was made. */
  stretchTo({ frame }: Body): number {
    return frame.px / (this.of?.frame.px ?? frame.px);
  }

  /** Whether there is a print, and all that is on the screen of a body is on it. */
  covers(body: Body, screen: Extent): boolean {
    if (!this.#place) return false;
    const { cut, isCut } = this.#place.reach;
    const { left, right, top, bottom } = cut;
    const { x, y, turn } = body.frame;
    if (isCut && turn !== this.of?.frame.turn) return false;
    const by = this.stretchTo(body);
    const isAcross = x + left * by <= 0 && x + right * by >= screen.width;
    return isAcross && y + top * by <= 0 && y + bottom * by >= screen.height;
  }

  /** Put it where a body is now, larger or smaller or turned if it has to be. */
  show(on: CanvasRenderingContext2D, body: Body, picture: Picture): void {
    if (!this.#place || !this.of) return;
    const { context, width, height, ...from } = this.#place;
    const { x, y, turn } = body.frame;
    const { dpr } = picture;
    const by = (this.stretchTo(body) * dpr) / from.dpr;
    const round = turn - this.of.frame.turn;
    if (Math.abs(by - 1) < 1e-5 && round === 0) {
      on.setTransform(1, 0, 0, 1, pixelOf(x, picture), pixelOf(y, picture));
    } else {
      const [cos, sin] = [Math.cos(round) * by, Math.sin(round) * by];
      on.setTransform(cos, sin, -sin, cos, x * dpr, y * dpr);
    }
    on.globalAlpha = body.strength;
    on.drawImage(context.canvas, 0, 0, width, height, -from.x, -from.y, width, height);
  }

  end(): void {
    this.#free();
    this.of = undefined;
  }

  /** Give back the memory it holds. A phone is slow to notice for itself. */
  #free(): void {
    if (this.#place) this.#place.context.canvas.width = this.#place.context.canvas.height = 0;
    this.#place = undefined;
  }

  /** The body for its drawing to look at, with note taken of what it looks at. */
  #note(body: Body): Body {
    this.of = body;
    this.looked = new Looked();
    return { ...body, view: this.looked.through(body.view) };
  }

  /** An empty canvas of at least that size. One that is large enough is wiped and used again, because making one is slow. */
  #blank(width: number, height: number, isCut: boolean): CanvasRenderingContext2D {
    const context = this.#place?.context ?? document.createElement('canvas').getContext('2d')!;
    const { canvas } = context;
    const all = canvas.width * canvas.height;
    if (canvas.width < width || canvas.height < height || all > 2 * width * height) {
      // a little larger than it has to be, for a thing that is growing
      const spare = isCut ? 1 : 1.1;
      canvas.width = Math.ceil(width * spare);
      canvas.height = Math.ceil(height * spare);
    } else {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, canvas.width, canvas.height);
    }
    return context;
  }
}
