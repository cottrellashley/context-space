import { clamp } from '../math/scalar.ts';
import type { Frame, Placement } from '../space/placement.ts';
import type { Inks, Line, Tone } from './inks.ts';
import type { Hatching, Lettering, Pen, Stroke, Trace } from './pen.ts';

type Context = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

/** The weight of a contour, in pixels, on a thing this tall: finer when it is small, and never so fine it goes grey. */
export const contour = (px: number): number => clamp(0.42 + px / 72, 0.8, 1.6);

/** Lines of tone closer than this run together into grey. In pixels. */
const CLOSEST = 1.7;

/** A pen for a canvas. One is made for each canvas, and it is moved from drawing to drawing with `begin`. */
export class CanvasPen implements Pen {
  readonly #to: Context;
  readonly dpr: number;
  inks: Inks;
  px = 1;
  /** How far the colour has been laid on, from 0 to 1. A plate was printed in ink first and coloured afterwards. */
  colour = 1;
  #line = 1;

  constructor(context: Context, inks: Inks, dpr = 1) {
    this.#to = context;
    this.inks = inks;
    this.dpr = dpr;
  }

  /** The canvas underneath, for a drawing that needs what the pen does not have. Such a drawing cannot change pens. */
  get canvas(): Context {
    return this.#to;
  }

  /** Put the pen where a thing is, with the thing's own units, and draw it. */
  begin(frame: Frame, draw: () => void, strength = 1): void {
    const c = this.#to;
    const cos = Math.cos(frame.turn) * frame.px * this.dpr;
    const sin = Math.sin(frame.turn) * frame.px * this.dpr;
    c.save();
    c.setTransform(cos, sin, -sin, cos, frame.x * this.dpr, frame.y * this.dpr);
    c.globalAlpha = strength;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    this.px = frame.px;
    this.#line = contour(frame.px);
    draw();
    c.restore();
  }

  ink(trace: Trace, stroke: Stroke = {}): void {
    const c = this.#to;
    const strength = stroke.strength ?? 1;
    const width = ((stroke.weight ?? 1) * this.#line) / this.px;
    // a canvas takes no notice of a width of 0, and would draw with the last one it was given
    if (strength <= 0 || width <= 0) return;
    c.beginPath();
    trace(c);
    c.lineWidth = width;
    c.strokeStyle = this.#colour(stroke.ink ?? 'ink');
    const plain = strength === 1 && !stroke.dash && stroke.ends !== 'flat';
    if (plain) {
      c.stroke();
      return;
    }
    c.save();
    c.globalAlpha *= strength;
    if (stroke.ends === 'flat') c.lineCap = 'butt';
    if (stroke.dash) {
      c.setLineDash(stroke.dash.map((d) => d * width));
      c.lineDashOffset = (stroke.dashFrom ?? 0) * width;
    }
    c.stroke();
    c.restore();
  }

  swell(points: ArrayLike<number>, weight: (i: number) => number, ink: Line | (string & {}) = 'ink'): void {
    const c = this.#to;
    const last = (points.length >> 1) - 1;
    const half = room(last + 1);
    for (let i = 0; i <= last; i++) half[i] = (weight(i) * this.#line) / this.px / 2;
    // One shape for all of it, because pieces laid end to end show where they meet.
    c.beginPath();
    for (let i = 1, from = 0; i <= last; i++) {
      // where it has no weight there is nothing to draw
      const gone = half[i]! <= 0;
      if (!gone || half[i - 1]! > 0) {
        if (i < last && !gone && !turnsBack(points, i)) continue;
        strip(c, points, half, from, i);
      }
      from = i;
    }
    c.fillStyle = this.#colour(ink);
    c.fill();
  }

  wash(
    trace: Trace,
    tone: Tone | (string & {}),
    how: { readonly shift?: number; readonly strength?: number } = {},
  ): void {
    const c = this.#to;
    const strength = (how.strength ?? 1) * this.colour;
    if (strength <= 0) return;
    const shift = how.shift ?? 0.035;
    c.save();
    c.globalAlpha *= strength;
    c.fillStyle = this.inks.tone[tone as Tone] ?? tone;
    if (shift !== 0) {
      c.beginPath();
      trace(c);
      c.clip();
      c.translate(shift, shift * 0.85);
    }
    c.beginPath();
    trace(c);
    c.fill();
    c.restore();
  }

  fill(trace: Trace, ink: Line | (string & {}) = 'ink', strength = 1): void {
    const c = this.#to;
    if (strength <= 0) return;
    const before = c.globalAlpha;
    c.globalAlpha = before * strength;
    c.fillStyle = this.#colour(ink);
    c.beginPath();
    trace(c);
    c.fill();
    c.globalAlpha = before;
  }

  clear(trace: Trace): void {
    const c = this.#to;
    c.fillStyle = this.inks.paper;
    c.beginPath();
    trace(c);
    c.fill();
  }

  hatch(within: Trace, lines: Hatching): void {
    const c = this.#to;
    const strength = lines.strength ?? 1;
    const weight = lines.weight ?? 0.5;
    if (strength <= 0 || weight <= 0) return;
    const gap = Math.max(lines.gap, CLOSEST / this.px);
    c.save();
    c.beginPath();
    within(c);
    c.clip();
    c.rotate(lines.angle);
    c.beginPath();
    // far enough to cover anything a drawing can reach, and always through 0 so that the lines stay where they are
    const reach = 1.5;
    const n = Math.ceil(reach / gap);
    for (let i = -n; i <= n; i++) {
      c.moveTo(-reach, i * gap);
      c.lineTo(reach, i * gap);
    }
    c.lineWidth = (weight * this.#line) / this.px;
    c.strokeStyle = this.#colour(lines.ink ?? 'ink');
    c.globalAlpha *= strength;
    c.stroke();
    c.restore();
  }

  dots(points: ArrayLike<number>, radius: number, ink: Line | (string & {}) = 'ink', strength = 1): void {
    const c = this.#to;
    if (strength <= 0) return;
    const before = c.globalAlpha;
    c.globalAlpha = before * strength;
    c.fillStyle = this.#colour(ink);
    if (radius * this.px < 0.75) {
      // a dot this small is a square to the eye, and a square is much quicker
      const side = radius * 1.8;
      for (let i = 0; i + 1 < points.length; i += 2) {
        c.fillRect(points[i]! - side / 2, points[i + 1]! - side / 2, side, side);
      }
    } else {
      c.beginPath();
      for (let i = 0; i + 1 < points.length; i += 2) {
        c.moveTo(points[i]! + radius, points[i + 1]!);
        c.arc(points[i]!, points[i + 1]!, radius, 0, Math.PI * 2);
      }
      c.fill();
    }
    c.globalAlpha = before;
  }

  letters(text: string, x: number, y: number, how: Lettering): void {
    const c = this.#to;
    const strength = how.strength ?? 1;
    if (strength <= 0) return;
    const face = how.face ?? 'ui';
    // type is set at its size on the screen, because browsers round very small sizes
    const size = how.size * this.px;
    c.save();
    c.translate(x, y);
    c.scale(1 / this.px, 1 / this.px);
    c.globalAlpha *= strength;
    c.font = `${face === 'italic' ? 'italic ' : ''}${size}px ${this.inks.face[face === 'italic' ? 'ui' : face]}`;
    c.textAlign = how.align ?? 'center';
    c.textBaseline = 'middle';
    c.fillStyle = this.#colour(how.ink ?? 'ink');
    c.fillText(text, 0, 0);
    c.restore();
  }

  within(trace: Trace, draw: () => void, side: 'inside' | 'outside' = 'inside'): void {
    const c = this.#to;
    c.save();
    c.beginPath();
    trace(c);
    if (side === 'outside') {
      const far = 8;
      c.rect(-far, -far, 2 * far, 2 * far);
      c.clip('evenodd');
    } else c.clip();
    draw();
    c.restore();
  }

  at(place: Placement, draw: () => void): void {
    const c = this.#to;
    const px = this.px;
    const line = this.#line;
    c.save();
    c.translate(place.x, place.y);
    if (place.turn) c.rotate(place.turn);
    c.scale(place.size, place.size);
    this.px = px * place.size;
    // a detail keeps the weight of the drawing it belongs to
    draw();
    this.px = px;
    this.#line = line;
    c.restore();
  }

  stretch(x: number, y: number, draw: () => void): void {
    const c = this.#to;
    c.save();
    // nothing can be drawn on a plane seen exactly from its edge
    c.scale(Math.abs(x) < 1e-4 ? 1e-4 : x, Math.abs(y) < 1e-4 ? 1e-4 : y);
    draw();
    c.restore();
  }

  faint(strength: number, draw: () => void): void {
    if (strength <= 0) return;
    const c = this.#to;
    const before = c.globalAlpha;
    c.globalAlpha = before * strength;
    draw();
    c.globalAlpha = before;
  }

  #colour(ink: string): string {
    return this.inks.line[ink as Line] ?? ink;
  }
}

let halves = new Float64Array(64);
/** Room for so many numbers, kept from one line to the next, because a drawing may have a thousand lines. */
function room(count: number): Float64Array {
  if (halves.length < count) halves = new Float64Array(2 * count);
  return halves;
}

/** Whether a line of points turns so sharply at the i-th that it has to be cut in two there. */
function turnsBack(points: ArrayLike<number>, i: number): boolean {
  const ax = points[2 * i]! - points[2 * i - 2]!;
  const ay = points[2 * i + 1]! - points[2 * i - 1]!;
  const bx = points[2 * i + 2]! - points[2 * i]!;
  const by = points[2 * i + 3]! - points[2 * i + 1]!;
  return ax * bx + ay * by < 0.5 * Math.sqrt((ax * ax + ay * ay) * (bx * bx + by * by));
}

/** Some of a line as a shape: up one side of it, round the end, and back down the other. */
function strip(to: Context, points: ArrayLike<number>, half: Float64Array, from: number, last: number): void {
  const beside = (i: number, side: 1 | -1): void => {
    const dx = points[2 * i + 2]! - points[2 * i - 2]!;
    const dy = points[2 * i + 3]! - points[2 * i - 1]!;
    const out = (side * half[i]!) / (Math.sqrt(dx * dx + dy * dy) || 1);
    to.lineTo(points[2 * i]! - dy * out, points[2 * i + 1]! + dx * out);
  };
  /** The way it goes where it comes to an end, as an angle. */
  const way = (i: number, before: number): number =>
    Math.atan2(points[2 * i + 1]! - points[2 * before + 1]!, points[2 * i]! - points[2 * before]!);
  const round = (i: number, angle: number): void => {
    if (half[i]! <= 0) to.lineTo(points[2 * i]!, points[2 * i + 1]!);
    else to.arc(points[2 * i]!, points[2 * i + 1]!, half[i]!, angle + Math.PI / 2, angle - Math.PI / 2, true);
  };
  const start = way(from, from + 1);
  to.moveTo(
    points[2 * from]! - Math.sin(start) * half[from]!,
    points[2 * from + 1]! + Math.cos(start) * half[from]!,
  );
  round(from, start);
  for (let i = from + 1; i < last; i++) beside(i, 1);
  round(last, way(last, last - 1));
  for (let i = last - 1; i > from; i--) beside(i, -1);
  to.closePath();
}
