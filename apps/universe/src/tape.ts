import { clamp } from '@hkp/engine';
import type { Line } from './pace.ts';

/** How far apart two seconds of watching are, in pixels. */
export const SECOND = 46;
const nice = (x: number): number => {
  const p = 10 ** Math.floor(Math.log10(x));
  return p * (x / p <= 1 ? 1 : x / p <= 2 ? 2 : x / p <= 5 ? 5 : 10);
};
const MONTHS = 'January February March April May June July August September October November December'.split(
  ' ',
);
export const NOW = 2026;

/** A moment as it is said at the head of the page. `fine` is how many years are worth telling apart. */
export function sayWhen(ago: number, fine: number): string {
  if (ago <= -12500) return `in ${sayWhen(-ago, fine).replace(' ago', '')}`;
  if (ago >= 12500) {
    const [n, word] =
      ago >= 1e12
        ? [ago / 1e12, ' trillion']
        : ago >= 1e9
          ? [ago / 1e9, ' billion']
          : ago >= 1e6
            ? [ago / 1e6, ' million']
            : [ago, ''];
    const step = fine / (ago >= 1e12 ? 1e12 : ago >= 1e9 ? 1e9 : ago >= 1e6 ? 1e6 : 1);
    const wanted = Math.ceil(-Math.log10(step * 1.01));
    const places = clamp(wanted, 0, 3);
    // where even the last figure cannot be seen to change, it need not stand there as nothing
    const said = wanted > 3 ? String(Number(n.toFixed(places))) : n.toFixed(places);
    const s = word ? said : (Math.round(n / 100) * 100).toLocaleString('en-GB');
    return `${s}${word} years ago`;
  }
  const year = NOW - ago;
  if (fine < 0.25 && year > 1582) {
    const whole = Math.floor(year);
    const leap = (whole % 4 === 0 && whole % 100 !== 0) || whole % 400 === 0;
    const t = new Date(Date.UTC(whole, 0, 1) + (year - whole) * (leap ? 366 : 365) * 864e5);
    const day = `${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]} ${t.getUTCFullYear()}`;
    if (fine > 0.003) return `${MONTHS[t.getUTCMonth()]} ${t.getUTCFullYear()}`;
    if (fine > 1e-4) return day;
    return `${day}, ${String(t.getUTCHours()).padStart(2, '0')}:${String(t.getUTCMinutes()).padStart(2, '0')}`;
  }
  const y = Math.floor(year + 1e-9);
  return y > 0
    ? y < 1000
      ? `AD ${y}`
      : String(y)
    : `${(1 - y).toLocaleString('en-GB').replace(',', y > -9999 ? '' : ',')} BC`;
}
/** The speed of time, as one would say it: "4 million years each second". */
export function saySpeed(v: number): string {
  const n = (x: number): string => {
    const p = 10 ** Math.max(0, Math.floor(Math.log10(x)));
    return (Math.round(x / p) * p).toLocaleString('en-GB');
  };
  const many = (x: number, word: string): string => (n(x) === '1' ? `one ${word}` : `${n(x)} ${word}s`);
  if (v >= 0.95e12) return `${n(v / 1e12)} trillion years each second`;
  if (v >= 0.95e9) return `${n(v / 1e9)} billion years each second`;
  if (v >= 0.95e6) return `${n(v / 1e6)} million years each second`;
  if (v >= 0.9) return `${many(v, 'year')} each second`;
  if (v >= 1.8 / 12) return `${many(v * 12, 'month')} each second`;
  if (v >= 1 / 365) return `${many(v * 365.25, 'day')} each second`;
  if (v >= 1 / 8766) return `${many(v * 8766, 'hour')} each second`;
  if (v >= 0.95 / 525960) return `${many(v * 525960, 'minute')} each second`;
  return `${many(Math.max(1, v * 3.15576e7), 'second')} each second`;
}

/** Whether a date is told as a year of the calendar, and not as so many years ago. */
const isYear = (ago: number, gap: number): boolean => Math.abs(ago) < 12500 && gap <= 1000;
/** Parts of a year that have a name of their own, in days: a month, some days, some hours and some minutes. */
const PARTS = [1 / 1440, 5 / 1440, 10 / 1440, 1 / 48, 1 / 24, 1 / 8, 1 / 4, 1 / 2, 1, 2, 5, 10, 30.4];
const daysIn = (y: number): number => ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365);
/** The year of a moment, and how many days of it have gone by. */
function dayOf(ago: number): { year: number; day: number } {
  const year = Math.floor(NOW - ago + 1e-12);
  return { year, day: (NOW - ago - year) * daysIn(year) };
}
/** The next larger gap that reads well. */
const roundGap = (x: number): number => {
  const part = PARTS.find((d) => d >= x * 365 * 0.999);
  return part === undefined ? nice(x) : part / 365;
};
/** A gap that reads well and is well under this one. It is always smaller, because the line looks for one until it fits. */
export const finer = (gap: number): number => {
  const next = roundGap(gap * 0.4);
  if (next < gap * 0.999) return next;
  return (PARTS.findLast((d) => d < gap * 365 * 0.999) ?? gap * 365 * 0.4) / 365;
};
/** The next round date from a moment on into the past, at so many years from one to the next. */
function whole(ago: number, gap: number): number {
  if (gap < 0.09) {
    const { year, day } = dayOf(ago);
    const step = gap * 365;
    let at = Math.floor(day / step + 1e-4) * step;
    if (step > 1) {
      // the days of a month are counted from its first one
      const t = new Date(Date.UTC(2000 + (year % 4 === 0 ? 0 : 1), 0, 1) + (day + 1e-4) * 864e5);
      const first = Math.floor(day + 1e-4) - t.getUTCDate() + 1;
      at = first + (step > 20 ? 0 : Math.floor((t.getUTCDate() - 1) / step) * step);
    }
    return NOW - (year + at / daysIn(year));
  }
  if (!isYear(ago, gap)) return Math.ceil(ago / gap - 1e-9) * gap;
  const year = NOW - ago;
  // there was no year 0, so before Christ the round numbers lie one year over
  const over = year < 0.5 && gap > 1.5 ? 1 : 0;
  return NOW - Math.floor((year - over) / gap + 1e-9) * gap - over;
}

/** The line of time at the foot of the page. The needle stands still and time runs under it. */
export class Tape {
  readonly #canvas: HTMLCanvasElement;
  readonly #c: CanvasRenderingContext2D;
  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    this.#c = canvas.getContext('2d')!;
  }
  draw(o: {
    line: Line;
    ago: number;
    first: number;
    last: number;
    speed: (ago: number) => number;
    marks: readonly { at: number; name: string }[];
    ink: string;
    muted: string;
    hi: string;
    dpr: number;
  }): void {
    const { clientWidth: W, clientHeight: H } = this.#canvas;
    if (!W) return;
    const [w, h] = [Math.round(W * o.dpr), Math.round(H * o.dpr)];
    if (this.#canvas.width !== w || this.#canvas.height !== h)
      [this.#canvas.width, this.#canvas.height] = [w, h];
    const c = this.#c;
    c.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    const mid = W / 2;
    const s0 = o.line.seconds(o.ago);
    const x = (ago: number): number => mid - (o.line.seconds(ago) - s0) * SECOND;
    // what the page has room for, and a little more, so that a dot is not cut off at the edge
    const youngest = o.line.ago(s0 - (W - mid + 6) / SECOND);
    const oldest = o.line.ago(s0 + (mid + 6) / SECOND);
    const [left, right] = [Math.max(0, x(oldest)), Math.min(W, x(youngest))];
    const Y = 16.5;
    c.strokeStyle = o.ink;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(left, Y);
    c.lineTo(right, Y);
    c.stroke();
    c.textAlign = 'center';
    c.font = 'italic 400 14px "TS Small", serif';
    // ticks: from the right, at whole numbers of whatever suits the speed there
    let ago = youngest;
    let last = youngest;
    let free = W + 40;
    let told = '';
    for (let i = 0; i < 60 && ago <= oldest; i++) {
      let gap = roundGap(Math.max(o.speed(ago) * (92 / SECOND), 2e-6));
      let at = whole(ago, gap);
      // where time slows down on the way there, the years lie further apart and more of them have room
      while (x(last) - x(Math.min(at, oldest)) > 190 && gap > 2e-6) {
        gap = finer(gap);
        at = whole(last + gap * 0.01, gap);
      }
      if (at > oldest) break;
      last = at;
      const px = x(at);
      const text = short(at, gap);
      const half = c.measureText(text).width / 2;
      c.beginPath();
      c.moveTo(px, Y - 5);
      c.lineTo(px, Y + 5);
      c.stroke();
      if (text && text !== told && px + half < free - 10 && px - half > 0 && px + half < W) {
        c.fillStyle = o.muted;
        c.fillText(text, px, Y + 21);
        free = px - half;
        told = text;
      }
      ago = at + gap * (isYear(ago, gap) ? 0.999 : 0.51);
    }
    c.fillStyle = o.ink;
    for (const m of o.marks) {
      if (m.at < youngest || m.at > oldest) continue;
      const px = x(m.at);
      c.beginPath();
      c.arc(px, Y, 2.6, 0, 7);
      c.fill();
    }
    c.beginPath();
    c.arc(mid, Y, 6.5, 0, 7);
    c.fillStyle = o.hi;
    c.fill();
    c.lineWidth = 1.4;
    c.stroke();
  }
}
function short(ago: number, gap: number): string {
  if (gap < 0.09) {
    const { year, day } = dayOf(ago);
    const t = new Date(Date.UTC(2000 + (year % 4 === 0 ? 0 : 1), 0, 1) + day * 864e5 + 500);
    const time = `${String(t.getUTCHours()).padStart(2, '0')}:${String(t.getUTCMinutes()).padStart(2, '0')}`;
    const old = ago >= 12500;
    if (gap * 365 < 0.99 && (old || time !== '00:00')) return time;
    const month = MONTHS[t.getUTCMonth()]!;
    // so long ago there was no calendar to tell the day by
    if (old) return t.getUTCDate() === 1 ? month : '';
    return gap * 365 > 20 ? month : `${t.getUTCDate()} ${month}`;
  }
  if (Math.abs(ago) < 1 && gap > 1000) return 'today';
  if (ago <= -12500 || (ago < 0 && gap > 1000)) return `in ${short(-ago, gap)}`;
  if (ago >= 12500 || gap > 1000) {
    // a date that would need more figures than can be read there goes without its name
    const in_ = (unit: number, places: number, word: string): string => {
      const n = Number((ago / unit).toFixed(places));
      return Math.abs(n * unit - ago) < gap * 0.1 ? `${n} ${word}` : '';
    };
    if (ago >= 1e12) return in_(1e12, 2, 'trillion');
    if (ago >= 1e9) return in_(1e9, gap < 1e6 ? 4 : 3, 'billion');
    if (ago >= 1e6) return in_(1e6, 3, 'million');
    return Math.round(ago).toLocaleString('en-GB');
  }
  if (gap >= 0.99) return sayWhen(ago, 1);
  return sayWhen(ago, gap * 0.4);
}
