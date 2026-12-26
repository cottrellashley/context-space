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

/** A drawing that has been inked once on a canvas of its own, and can be shown again and again. */
export class Print {
  readonly #canvas = document.createElement('canvas');
  readonly #context = this.#canvas.getContext('2d')!;
  /** The body it was made from. Nothing, if it has not been made yet. */
  of: Body | undefined;
  looked = new Looked();
  #dpr = 1;
  /** How much of the canvas is used, and where the middle of the thing is on it, in whole pixels of the device. */
  #width = 0;
  #height = 0;
  #x = 0;
  #y = 0;
  #cut: Edges = { left: -FAR, right: FAR, top: -FAR, bottom: FAR };
  /** How long it took to make, in milliseconds. */
  took = 0;
  /** When the thing was last drawn, here or straight on the page, and when it was last on the screen, in pictures. */
  made = 0;
  shown = 0;
  /** In how many pictures on end it has been another drawing each time. */
  restless = 0;
  /** The thing was drawn straight on the page, and there is nothing here to show. */
  isBare = false;

  /** What it takes of the memory of the device, in pixels. */
  get pixels(): number {
    return this.#canvas.width * this.#canvas.height;
  }

  make(body: Body, reach: Reach, { dpr, inks }: Picture, on: CanvasRenderingContext2D): void {
    const began = performance.now();
    this.isBare = false;
    this.of = body;
    this.looked = new Looked();
    this.#dpr = dpr;
    this.#cut = reach.cut;
    // the middle is on a whole pixel, so that a line comes out as sharp here as it would on the page
    this.#x = Math.ceil(-reach.left * dpr);
    this.#y = Math.ceil(-reach.top * dpr);
    this.#width = Math.max(0, this.#x + Math.ceil(reach.right * dpr));
    this.#height = Math.max(0, this.#y + Math.ceil(reach.bottom * dpr));
    this.#clear();
    const { px, turn } = body.frame;
    try {
      if (this.#isEmpty) return;
      const pen = new CanvasPen(this.#context, inks, dpr);
      const view = this.looked.through(body.view);
      drawBody(pen, { ...body, view, strength: 1 }, { x: this.#x / dpr, y: this.#y / dpr, px, turn });
      // The browser puts off all this work until the canvas is used. Used here, it is done now, and its time counts.
      on.drawImage(this.#canvas, 0, 0, 1, 1, 0, 0, 1, 1);
    } finally {
      this.took = performance.now() - began;
    }
  }

  /** Draw the thing straight on the page instead. Nothing is kept but what the drawing looked at. */
  pass(pen: CanvasPen, body: Body, frame: Frame): void {
    this.#free();
    this.isBare = true;
    this.of = body;
    this.looked = new Looked();
    drawBody(pen, { ...body, view: this.looked.through(body.view) }, frame);
  }

  /** Whether it was made as large and as sharp, and turned as far, as a body is now. */
  isExact({ frame }: Body, dpr: number): boolean {
    const was = this.of?.frame;
    return was !== undefined && was.px === frame.px && was.turn === frame.turn && this.#dpr === dpr;
  }

  /** How many times larger the thing is now than when this was made. */
  stretchTo({ frame }: Body): number {
    return frame.px / (this.of?.frame.px ?? frame.px);
  }

  /** Whether all that is on the screen of a body is on it. */
  covers(body: Body, screen: Extent): boolean {
    const { x, y, turn } = body.frame;
    if (this.#isCut && turn !== this.of?.frame.turn) return false;
    const by = this.stretchTo(body);
    const { left, right, top, bottom } = this.#cut;
    const isAcross = x + left * by <= 0 && x + right * by >= screen.width;
    return isAcross && y + top * by <= 0 && y + bottom * by >= screen.height;
  }

  /** Put it where a body is now, larger or smaller or turned if it has to be. */
  show(on: CanvasRenderingContext2D, body: Body, picture: Picture): void {
    if (!this.of || this.#isEmpty) return;
    const { x, y, turn } = body.frame;
    const { dpr } = picture;
    const by = (this.stretchTo(body) * dpr) / this.#dpr;
    const round = turn - this.of.frame.turn;
    if (Math.abs(by - 1) < 1e-5 && round === 0) {
      on.setTransform(1, 0, 0, 1, pixelOf(x, picture), pixelOf(y, picture));
    } else {
      const [cos, sin] = [Math.cos(round) * by, Math.sin(round) * by];
      on.setTransform(cos, sin, -sin, cos, x * dpr, y * dpr);
    }
    on.globalAlpha = body.strength;
    const [w, h] = [this.#width, this.#height];
    on.drawImage(this.#canvas, 0, 0, w, h, -this.#x, -this.#y, w, h);
  }

  end(): void {
    this.#free();
    this.of = undefined;
  }

  /** Give back the memory it holds. A phone is slow to notice for itself. */
  #free(): void {
    if (this.pixels > 0) this.#canvas.width = this.#canvas.height = 0;
  }

  get #isEmpty(): boolean {
    return this.#width === 0 || this.#height === 0;
  }

  get #isCut(): boolean {
    return Object.values(this.#cut).some(Number.isFinite);
  }

  #clear(): void {
    const { width, height } = this.#canvas;
    const [w, h] = [this.#width, this.#height];
    if (width < w || height < h || width * height > 2 * w * h) {
      // a little larger than it has to be, for a thing that is growing
      const spare = this.#isCut ? 1 : 1.1;
      this.#canvas.width = Math.ceil(w * spare);
      this.#canvas.height = Math.ceil(h * spare);
    } else {
      // a canvas that is large enough is wiped and used again, because making one is slow
      this.#context.setTransform(1, 0, 0, 1, 0, 0);
      this.#context.clearRect(0, 0, width, height);
    }
  }
}
