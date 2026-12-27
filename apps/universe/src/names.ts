import { clamp } from '@hkp/engine';

export interface Name {
  readonly key: string;
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly size: number;
  /** Which comes first when there is not room for all. */
  readonly rank: number;
  readonly face?: 'caps' | 'italic';
  readonly align?: 'center' | 'left' | 'right';
  /** Where a touch on it leads. */
  readonly to?: (() => void) | undefined;
  readonly spread?: number;
  /** Where to draw a small ring, for something that is a point on the ground. */
  readonly ring?: readonly [number, number];
  /** What is being told of. It is marked with the highlighter, and a line leads from it to that point. */
  readonly told?: readonly [number, number];
}
interface Shown {
  name: Name;
  k: number;
  on: boolean;
}

/** Names, as many as there is room for. One that has been given its place keeps it, so that they do not flicker. */
export class Names {
  readonly #canvas: HTMLCanvasElement;
  readonly #c: CanvasRenderingContext2D;
  readonly #shown = new Map<string, Shown>();
  #hits: { x: number; y: number; w: number; h: number; to: () => void }[] = [];
  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    this.#c = canvas.getContext('2d')!;
  }
  draw(
    names: readonly Name[],
    keep: readonly { x: number; y: number; w: number; h: number }[],
    o: {
      w: number;
      h: number;
      dpr: number;
      ink: string;
      paper: string;
      hi: string;
      dark: boolean;
      dt: number;
    },
  ): void {
    const [w, h] = [Math.round(o.w * o.dpr), Math.round(o.h * o.dpr)];
    if (this.#canvas.width !== w || this.#canvas.height !== h)
      [this.#canvas.width, this.#canvas.height] = [w, h];
    const c = this.#c;
    c.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
    c.clearRect(0, 0, o.w, o.h);
    const boxes = [...keep];
    this.#hits = [];
    for (const s of this.#shown.values()) s.on = false;
    const worth = (n: Name): number => n.rank * ((this.#shown.get(n.key)?.k ?? 0) > 0.3 ? 1.35 : 1);
    for (const n of [...names].sort((a, b) => worth(b) - worth(a))) {
      c.font = font(n);
      const wide = c.measureText(n.text).width * (1 + (n.spread ?? 0));
      const x0 = n.align === 'left' ? n.x : n.align === 'right' ? n.x - wide : n.x - wide / 2;
      const box = { x: x0 - 4, y: n.y - n.size * 0.62, w: wide + 8, h: n.size * 1.24 };
      if (box.x < 4 || box.x + box.w > o.w - 4 || box.y < 4 || box.y + box.h > o.h - 4) continue;
      if (
        boxes.some(
          (b) => box.x < b.x + b.w && b.x < box.x + box.w && box.y < b.y + b.h && b.y < box.y + box.h,
        )
      )
        continue;
      boxes.push(box);
      const s = this.#shown.get(n.key) ?? { name: n, k: 0, on: true };
      s.name = n;
      s.on = true;
      this.#shown.set(n.key, s);
      if (n.to) this.#hits.push({ ...box, to: n.to });
    }
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    for (const [key, s] of this.#shown) {
      s.k = clamp(s.k + (s.on ? o.dt : -o.dt) * 4);
      if (!s.on && s.k <= 0) {
        this.#shown.delete(key);
        continue;
      }
      const n = s.name;
      c.font = font(n);
      c.globalAlpha = s.k;
      c.textAlign = n.align ?? 'center';
      c.letterSpacing = `${(n.spread ?? 0) * n.size * 0.5}px`;
      c.strokeStyle = o.paper;
      c.fillStyle = o.ink;
      c.lineWidth = 4.4;
      if (n.told) marked(c, n, n.told, { ...o, k: s.k });
      c.globalAlpha = s.k * 0.88;
      c.strokeText(n.text, n.x, n.y);
      if (n.ring) {
        c.beginPath();
        c.arc(n.ring[0], n.ring[1], 3.2, 0, 7);
        c.stroke();
        c.strokeStyle = o.ink;
        c.lineWidth = 1.3;
        c.globalAlpha = s.k;
        c.stroke();
      }
      c.globalAlpha = s.k;
      c.fillText(n.text, n.x, n.y);
    }
    c.globalAlpha = 1;
  }
  at(x: number, y: number): (() => void) | undefined {
    return this.#hits.find((b) => x > b.x - 6 && x < b.x + b.w + 6 && y > b.y - 9 && y < b.y + b.h + 9)?.to;
  }
}
/** The mark behind a name that is told of: the lower half of it on paper, and a line under it on the blackboard. */
function marked(
  c: CanvasRenderingContext2D,
  n: Name,
  [x, y]: readonly [number, number],
  o: { ink: string; paper: string; hi: string; dark: boolean; k: number },
): void {
  const wide = c.measureText(n.text).width;
  const foot = n.y + n.size * 0.5;
  c.save();
  c.globalAlpha = o.k;
  c.lineCap = 'round';
  for (const [colour, thick] of [
    [o.paper, 4],
    [o.ink, 1.3],
  ] as const) {
    [c.strokeStyle, c.lineWidth] = [colour, thick];
    c.beginPath();
    c.moveTo(n.x, foot + 2);
    c.lineTo(x, y);
    c.stroke();
  }
  c.fillStyle = o.paper;
  c.globalAlpha = o.k * 0.88;
  c.fillRect(n.x - wide / 2 - 4, n.y - n.size * 0.6, wide + 8, n.size * 1.15);
  c.globalAlpha = o.k;
  c.fillStyle = o.hi;
  c.fillRect(n.x - wide / 2 - 4, o.dark ? foot - 1 : n.y, wide + 8, o.dark ? 2 : n.size * 0.52);
  c.restore();
}
const font = (n: Name): string =>
  n.face === 'italic' ? `italic 400 ${n.size}px "TS Small", serif` : `400 ${n.size}px "TS Caps", serif`;
