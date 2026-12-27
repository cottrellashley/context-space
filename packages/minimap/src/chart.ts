import { SHEETS } from './types.ts';

/** How the chart lies in its own space, in pixels when it is at its largest. */
export interface Frame {
  readonly w: number;
  readonly h: number;
  readonly tall: boolean;
  /** The front sheet. */
  readonly x: number;
  readonly y: number;
  readonly sw: number;
  readonly sh: number;
  readonly head: number;
  /** How far each sheet lies behind the one before it. */
  readonly back: readonly [left: number, right: number, up: number];
}
export function frameOf(w: number, h: number): Frame {
  const tall = w < 600;
  const n = SHEETS.length - 1;
  const up = h < 420 ? 5 : tall ? 15 : 16;
  const back = [tall ? 8 : Math.min(28, w * 0.026), tall ? 2.5 : 7, up] as const;
  const x = tall ? 30 : 84;
  const y = n * up + 6;
  return {
    ...{ w, h, tall, x, y, back, head: tall ? 32 : 36 },
    sw: w - x - n * back[1] - 4,
    sh: h - y - (tall ? 44 : 58),
  };
}
/** The scale is not even: where there is more to see there is more room. */
export const TICKS = [
  ['atom', 0.1],
  ['cell', 0.27],
  ['person', 0.45],
  ['city', 0.61],
  ['planet', 0.78],
  ['galaxy', 0.92],
] as const;
export const ROWS = [
  ['matter', 0.13],
  ['life', 0.38],
  ['minds', 0.62],
  ['culture', 0.85],
] as const;

export interface Inks {
  readonly ink: string;
  readonly muted: string;
  readonly rule: string;
  readonly paper: string;
  readonly under: string;
  readonly mind: string;
  readonly mindWash: string;
}
/** Draws the stack, the sheet in front and its two axes. `deep` is how far down the stack the date is. */
export function drawSheets(
  c: CanvasRenderingContext2D,
  f: Frame,
  deep: number,
  inks: Inks,
  scale: number,
  high: number,
  idea: number,
): void {
  const { x, y, sw, sh, back, head, tall } = f;
  const small = scale < 0.6;
  const px = 1 / Math.max(scale, 0.3);
  c.clearRect(0, 0, f.w, f.h);
  c.lineJoin = 'round';
  c.lineWidth = Math.max(0.8, 0.7 * px);
  const last = SHEETS.length - 1;
  for (let i = last; i > deep; i--) {
    const d = i - deep;
    const [a, b, t] = [x + back[0] * d, x + sw + back[1] * d, y - back[2] * d];
    c.fillStyle = inks.under;
    c.strokeStyle = inks.muted;
    c.beginPath();
    c.rect(a, t, b - a, sh - back[2] * d * 1.1 + back[2] * d);
    c.fill();
    c.stroke();
  }
  c.fillStyle = inks.paper;
  c.strokeStyle = inks.ink;
  c.fillRect(x, y, sw, sh);
  c.strokeRect(x, y, sw, sh);
  if (!small) {
    c.strokeStyle = inks.rule;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(x, y + head);
    c.lineTo(x + sw, y + head);
    c.stroke();
    c.setLineDash([1, 4]);
    c.beginPath();
    for (const [, u] of TICKS) {
      c.moveTo(x + u * sw, y + head);
      c.lineTo(x + u * sw, y + sh);
    }
    c.stroke();
    c.setLineDash([]);
  }
  // ideas have a sheet of their own, because they have no size
  if (idea > 0.01) {
    const [bx, by, bw, bh] = ideaBox(f);
    c.globalAlpha = idea;
    c.fillStyle = inks.mindWash;
    c.strokeStyle = inks.mind;
    c.fillRect(bx, by, bw, bh);
    c.strokeRect(bx, by, bw, bh);
    c.globalAlpha = 1;
  }
  // the axes
  c.strokeStyle = c.fillStyle = inks.ink;
  c.lineWidth = 1.8 * Math.min(px, 2);
  const a = 5 * Math.min(px, 2);
  const arrow = (x0: number, y0: number, x1: number, y1: number): void => {
    const g = Math.atan2(y1 - y0, x1 - x0);
    c.beginPath();
    c.moveTo(x0, y0);
    c.lineTo(x1, y1);
    c.moveTo(x1 - a * 1.6 * Math.cos(g - 0.5), y1 - a * 1.6 * Math.sin(g - 0.5));
    c.lineTo(x1, y1);
    c.lineTo(x1 - a * 1.6 * Math.cos(g + 0.5), y1 - a * 1.6 * Math.sin(g + 0.5));
    c.stroke();
  };
  arrow(x, y + sh, x + sw + 3, y + sh);
  // nothing was more organised than this yet
  arrow(x, y + sh, x, y + sh - (sh - head) * high);
  const left = last - deep;
  if (left > 0.4) arrow(x, y, x + back[0] * left, y - back[2] * left);
  c.textBaseline = 'alphabetic';
  if (small) {
    c.font = `${15 * px}px "TS Display"`;
    c.fillText('Map', x + 5 * px, y + 15 * px);
    if (tall) return;
    c.fillText('Scale', x, y + sh + 17 * px);
    c.save();
    c.translate(x - 6 * px, y + sh);
    c.rotate(-Math.PI / 2);
    c.fillText('Complexity', 0, 0);
    c.restore();
    return;
  }
  const words = (big: string, more: string, size: number): void => {
    c.fillStyle = inks.ink;
    c.font = `${size}px "TS Display"`;
    c.fillText(big, 0, 0);
    const w = c.measureText(big).width;
    if (tall) return;
    c.fillStyle = inks.muted;
    c.font = 'italic 16px "TS Small"';
    c.fillText(more, w + 10, 0);
  };
  c.textAlign = 'center';
  c.font = `italic ${f.w < 350 ? 11.5 : tall ? 13 : 15}px "TS Small"`;
  c.fillStyle = inks.muted;
  for (const [t, u] of TICKS) c.fillText(t, x + u * sw, y + sh + 16);
  const up = (v: number): number => y + sh - v * (sh - head);
  c.save();
  c.translate(x - 8, 0);
  c.rotate(-Math.PI / 2);
  for (const [t, v] of ROWS) if (v < high + 0.02) c.fillText(t, -up(v), 0);
  c.restore();
  c.textAlign = 'left';
  c.save();
  c.translate(x, y + sh + (tall ? 38 : 46));
  words('Scale', 'how large a thing is', tall ? 20 : 27);
  c.restore();
  // further down the stack the way back to today stands here
  if (tall && deep < 0.02) {
    c.save();
    c.translate(x + 62, y + sh + 38);
    c.fillStyle = inks.muted;
    c.font = 'italic 14px "TS Small"';
    c.fillText('how large a thing is', 0, 0);
    c.restore();
  }
  c.save();
  c.translate(x - (tall ? 0 : 34), y + sh);
  c.rotate(-Math.PI / 2);
  if (!tall) words('Complexity', 'how organised it is', 27);
  c.restore();
}
/** Where the sheet of ideas lies: left, top, width, height. */
export function ideaBox(f: Frame): readonly [number, number, number, number] {
  const { x, y, sw, sh, head, tall } = f;
  const h = sh - head;
  return tall
    ? [x + sw * 0.025, y + head + h * 0.045, sw * 0.29, h * 0.26]
    : [x + sw * 0.03, y + head + h * 0.045, sw * 0.28, h * 0.31];
}
