import { clamp, mix } from '@hkp/engine';
import { agoAt, deepOf, SHEETS, TYPES } from '@hkp/minimap';

/**
 * The floor of the block. The map stands on it as one page, which is the whole universe at one date. Its left and right are
 * the sizes of things, as on the page, and its depth is time: the Big Bang is in front and today is at the back. So the
 * page moves along the floor when the date changes, and what is on the floor is all that there has ever been.
 */

/** How far the page moves from the beginning to today, in pixels across and up. */
export const RUN = [70, 112] as const;
/** The foot of the mountain on the map, from its left edge and its top, and how large the map is, in its own pixels. */
const MAP = { wide: 330, left: 15, right: 319, foot: 259, high: 276 } as const;
const [SMALLEST, LARGEST] = [-35, 26.6];
const LAST = SHEETS.length - 1;

export interface Life {
  /** A power of ten of a metre. */
  readonly size: number;
  /** Years before today. */
  readonly from: number;
  readonly to: number;
}
export interface FloorState {
  readonly ago: number;
  readonly across: number;
  /** The life of what the reader is with. */
  readonly life: Life | undefined;
  readonly scale: number;
  readonly dpr: number;
  readonly inks: {
    readonly paper: string;
    readonly ink: string;
    readonly muted: string;
    readonly rule: string;
    readonly hi: string;
    readonly mind: string;
  };
}
/** How much room the map and its floor take. */
export const roomFor = (scale: number): { w: number; h: number } => ({
  w: MAP.wide * scale + RUN[0],
  h: MAP.high * scale + RUN[1] + 20,
});
/** From 0 at the beginning to 1 today. */
const depth = (ago: number): number => 1 - deepOf(Math.max(0, ago)) / LAST;
/** Where the page stands, from the left and the top of that room. */
export const standsAt = (ago: number): readonly [x: number, y: number] => {
  const t = depth(ago);
  return [RUN[0] * t, RUN[1] * (1 - t)];
};
/** How far light had come, as the edge of what could be known: the page is only as wide as that. */
function edge(ago: number): number {
  const age = Math.max(1e-13, 1.3787e10 - ago);
  return clamp(Math.log10(age * 9.46e15 * mix(2, 3.3, clamp(age / 1.3787e10))), SMALLEST + 4, LARGEST);
}

export class Floor {
  readonly #canvas: HTMLCanvasElement;
  readonly #c: CanvasRenderingContext2D;
  #scale = 1;
  #tug = false;

  constructor(canvas: HTMLCanvasElement, date: (ago: number, atOnce: boolean) => void) {
    this.#canvas = canvas;
    this.#c = canvas.getContext('2d')!;
    const at = (e: PointerEvent): number => {
      const box = canvas.getBoundingClientRect();
      const y = e.clientY - box.top;
      const foot = MAP.foot * this.#scale;
      return agoAt(clamp((y - foot) / RUN[1]) * LAST);
    };
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      this.#tug = true;
      date(at(e), true);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (this.#tug) date(at(e), true);
    });
    const end = (): void => {
      this.#tug = false;
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }

  draw(s: FloorState): void {
    const { w, h } = roomFor(s.scale);
    this.#scale = s.scale;
    const [cw, ch] = [Math.round(w * s.dpr), Math.round(h * s.dpr)];
    const el = this.#canvas;
    if (el.width !== cw || el.height !== ch) {
      [el.width, el.height] = [cw, ch];
      [el.style.width, el.style.height] = [`${w}px`, `${h}px`];
    }
    const c = this.#c;
    c.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const { ink, muted, rule, hi, paper, mind } = s.inks;
    const at = (size: number, ago: number): [number, number] => {
      const t = depth(ago);
      const u = clamp((size - SMALLEST) / (LARGEST - SMALLEST));
      return [mix(MAP.left, MAP.right, u) * s.scale + RUN[0] * t, MAP.foot * s.scale + RUN[1] * (1 - t)];
    };
    const dates = Array.from({ length: 61 }, (_, i) => agoAt((1 - i / 60) * LAST));
    // the floor is as wide as what could be known, so it opens from the beginning like a fan
    const outline = (): void => {
      c.beginPath();
      dates.forEach((ago, i) => {
        const p = at(edge(ago), ago);
        if (i) c.lineTo(...p);
        else c.moveTo(...p);
      });
      c.lineTo(...at(SMALLEST, 0));
      c.lineTo(...at(SMALLEST, agoAt(LAST)));
      c.closePath();
    };
    outline();
    c.fillStyle = paper;
    c.fill();
    c.save();
    c.clip();
    // what has been until now has a wash, and what comes after is only paper
    const [, now] = at(0, s.ago);
    c.fillStyle = ink;
    c.globalAlpha = 0.055;
    c.fillRect(0, now, w, h);
    c.globalAlpha = 1;
    c.lineWidth = 0.8;
    for (const { ago } of SHEETS) {
      c.beginPath();
      c.moveTo(...at(SMALLEST, ago));
      c.lineTo(...at(LARGEST, ago));
      c.strokeStyle = rule;
      c.stroke();
    }
    // every type of thing is a line, from when there was the first of them
    for (const t of TYPES) {
      const seen = t.from >= s.ago;
      c.beginPath();
      c.moveTo(...at(t.size, t.from));
      c.lineTo(...at(t.size, 0));
      c.strokeStyle = t.level > 5 ? mind : ink;
      c.globalAlpha = seen ? 0.62 : 0.28;
      c.lineWidth = 0.9;
      c.setLineDash(seen ? [] : [2, 3]);
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.arc(...at(t.size, t.from), 1.9, 0, 7);
      c.fillStyle = c.strokeStyle;
      c.fill();
      c.globalAlpha = 1;
    }
    c.restore();
    outline();
    c.strokeStyle = muted;
    c.lineWidth = 1;
    c.stroke();
    if (s.life) {
      // the whole life of what the reader is with
      const { size, from, to } = s.life;
      const [a, b] = [at(size, from), at(size, to)];
      for (const [colour, wide] of [
        [ink, 5.4],
        [hi, 3.6],
      ] as const) {
        c.beginPath();
        c.moveTo(...a);
        // what was over in a moment is still something
        c.lineTo(b[0] + 0.6, b[1] - 1);
        c.strokeStyle = colour;
        c.lineWidth = wide;
        c.lineCap = 'round';
        c.stroke();
        c.lineCap = 'butt';
      }
    }
    // the edge of the page on the floor, and where the reader is on it
    c.beginPath();
    c.moveTo(...at(SMALLEST, s.ago));
    c.lineTo(...at(Math.max(edge(s.ago), Math.log10(s.across)), s.ago));
    c.strokeStyle = ink;
    c.lineWidth = 1.6;
    c.stroke();
    c.beginPath();
    c.arc(...at(Math.log10(s.across), s.ago), 4.6, 0, 7);
    c.fillStyle = hi;
    c.fill();
    c.lineWidth = 1.1;
    c.stroke();
    c.font = 'italic 400 12.5px "TS Small", serif';
    c.fillStyle = ink;
    c.textAlign = 'left';
    const [fx, fy] = at(SMALLEST, agoAt(LAST));
    c.fillText('the Big Bang', fx - 2, fy + 14);
    // the far edge is hidden behind the page when the page stands there, and then the page says the date itself
    if (depth(s.ago) < 0.6) {
      c.textAlign = 'right';
      c.fillText('today', w - 4, MAP.foot * s.scale - 5);
    }
  }
}
