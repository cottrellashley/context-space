import { clamp, mix } from '@hkp/engine';
import {
  along,
  COLUMNS,
  carried,
  FOOT,
  FRAME,
  grownAt,
  H,
  HEIGHTS,
  heightAt,
  horizonAt,
  inside,
  LARGEST,
  LEFT,
  type Places,
  type Point,
  placesAt,
  type Rect,
  SKY,
  SMALLEST,
  SOFT,
  SUMMIT,
  up,
  W,
} from './ground.ts';
import type { Stream } from './streams.ts';
import { deepOf, SHEETS, TYPES } from './types.ts';

export interface Inks {
  readonly paper: string;
  readonly ink: string;
  readonly muted: string;
  readonly rule: string;
  readonly stream: string;
  readonly mind: string;
  readonly maths: string;
  readonly hi: string;
  readonly dark: boolean;
}
/** A name on the chart of the mind or of mathematics. */
export interface Named {
  readonly id: string;
  readonly name: string;
  /** Where it is, in parts of its world across and down. */
  readonly at: Point;
  /** Years before today that somebody first thought of it. */
  readonly from: number;
}
/** An open disc pushes everything round it aside. */
export interface Lens {
  readonly from: Point;
  readonly to: Point;
  readonly r: number;
  /** From 0, shut, to 1. */
  readonly open: number;
}
export interface Scene {
  /** How far in the reader is: 0 is the physical world, 1 the mind and 2 mathematics. */
  readonly deep: number;
  readonly ago: number;
  readonly sec: number;
  /** How many pixels of the page one of the map's is. Below about 0.8 there is no room for words. */
  readonly scale: number;
  readonly lens: Lens | undefined;
  /** What the pointer is on. */
  readonly hot: string | undefined;
  /** What the reader is with, as the names of types and subjects. */
  readonly with: ReadonlySet<string>;
  /** How wide the view of the universe is, as a power of ten of a metre, and how organised the thing in it is. */
  readonly size: number;
  readonly level: number;
  /** Where the reader is in the mind, in parts of it, if the mind is open. */
  readonly thought: { readonly at: Point; readonly wide: number; readonly maths?: Point } | undefined;
  readonly fields: readonly Named[];
  readonly subjects: readonly Named[];
  readonly streams: readonly Stream[];
  readonly inks: Inks;
}
/** Where the circle of the mathematics that matter obeys lies in mathematics: its middle, and how wide it is. */
export function circleIn({ maths }: Places, deep: number): { at: Point; r: number } {
  const b = clamp(deep - 1);
  const a = clamp(deep);
  return {
    at: inside(maths, [mix(mix(0.125, 0.15, a), 0.19, b), mix(mix(0.5, 0.4, a), 0.62, b)]),
    r: mix(mix(9.5, 13, a), 42, b),
  };
}
/** One colour laid thinly over another. */
export function laid(over: string, under: string, part: number): string {
  const of = (s: string): number[] => [1, 3, 5].map((i) => Number.parseInt(s.slice(i, i + 2), 16));
  const low = of(under);
  const at = of(over).map((v, i) => Math.round(mix(low[i]!, v, clamp(part))));
  return `#${at.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
const CAPS = '"TS Caps", serif';
const SMALL = '"TS Small", serif';

const caps = (px: number): string => `400 ${px}px ${CAPS}`;
const italic = (px: number): string => `italic 400 ${px}px ${SMALL}`;

/** What everything on the map is drawn with: a line, and words that no line runs through. */
function penOn(c: CanvasRenderingContext2D, { inks, scale }: Scene) {
  const words = clamp((scale - 0.72) / 0.12);
  // on a very small map a line is still a line
  const thin = Math.min(2.2, 1 / scale);
  const line = (points: readonly Point[]): void => {
    points.forEach(([x, y], i) => {
      if (i) c.lineTo(x, y);
      else c.moveTo(x, y);
    });
  };
  const stroke = (colour: string, wide: number, alpha = 1): void => {
    c.globalAlpha = alpha;
    c.strokeStyle = colour;
    c.lineWidth = wide * thin;
    c.stroke();
    c.globalAlpha = 1;
  };
  /** Words with a little of what they lie on round them, so that no line runs through a letter. */
  const write = (
    text: string,
    [x, y]: Point,
    o: {
      font: string;
      colour: string;
      align?: CanvasTextAlign;
      alpha?: number;
      on?: boolean;
      space?: number;
      over?: string;
    },
  ): void => {
    const alpha = (o.alpha ?? 1) * words;
    if (alpha < 0.01) return;
    c.font = o.font;
    c.textAlign = o.align ?? 'left';
    c.textBaseline = 'alphabetic';
    c.letterSpacing = `${o.space ?? 0}px`;
    c.globalAlpha = alpha;
    c.lineJoin = 'round';
    c.strokeStyle = o.over ?? inks.paper;
    c.lineWidth = 3.6;
    c.strokeText(text, x, y);
    if (o.on) {
      const w = c.measureText(text).width;
      const l = x - (o.align === 'right' ? w : o.align === 'center' ? w / 2 : 0);
      c.fillStyle = inks.hi;
      if (inks.dark) c.fillRect(l - 1, y + 2.4, w + 2, 1.5);
      else c.fillRect(l - 2, y - 4.6, w + 4, 6.6);
    }
    c.fillStyle = o.colour;
    c.fillText(text, x, y);
    c.globalAlpha = 1;
    c.letterSpacing = '0px';
  };
  const long = (text: string, font: string, space: number): number => {
    c.font = font;
    return c.measureText(text).width + text.length * space;
  };
  return { thin, words, line, stroke, write, long };
}

/** Everything on the map except the pictures on a disc and the line of time. */
export function drawChart(c: CanvasRenderingContext2D, s: Scene): void {
  const { inks, deep, ago, scale } = s;
  const { thin, words, line, stroke, write, long } = penOn(c, s);
  const places = placesAt(deep);
  const a = clamp(deep);
  const b = clamp(deep - 1);
  const minds = clamp((4.95 - deepOf(ago)) * 6);
  const { lens } = s;
  // what the names lie on
  const inMatter = laid(inks.ink, inks.paper, inks.dark ? 0.06 : 0.05);
  const inMind = laid(inks.mind, inks.paper, (inks.dark ? 0.13 : 0.075) * minds * mix(1, 0.72, a));
  const squared = laid(inks.maths, inks.paper, (inks.dark ? 0.15 : 0.085) * minds * mix(1, 0.8, b));
  const bend = (p: Point): Point => {
    if (!lens || lens.open < 0.004) return p;
    const { from, to, open } = lens;
    const [dx, dy] = [p[0] - from[0], p[1] - from[1]];
    // what is near goes along with the disc, and then it makes room for it
    const near = open * Math.exp(-(dx * dx + dy * dy) / (2.2 * lens.r) ** 2);
    const q: Point = [p[0] + (to[0] - from[0]) * near, p[1] + (to[1] - from[1]) * near];
    const [x, y] = [q[0] - to[0], q[1] - to[1]];
    const d = Math.hypot(x, y) || 0.01;
    const r = lens.r * open;
    const k = (d ** 2.6 + r ** 2.6) ** (1 / 2.6) / d;
    return [to[0] + x * k, to[1] + y * k];
  };
  /** The physical world is carried along when the sky opens. */
  const world = (p: Point): Point => bend(a ? carried(SKY, places.mind, p) : p);
  const box = ([x, y, w, h]: Rect, r: number): Point[] => {
    const out: Point[] = [];
    const side = (x0: number, y0: number, x1: number, y1: number): void => {
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / (lens?.open ? 6 : 400)));
      for (let i = 0; i <= n; i++) out.push(bend([mix(x0, x1, i / n), mix(y0, y1, i / n)]));
    };
    const turn = (cx: number, cy: number, from: number): void => {
      for (let i = 1; i < 5; i++) {
        const g = from + (i / 5) * (Math.PI / 2);
        out.push(bend([cx + Math.cos(g) * r, cy + Math.sin(g) * r]));
      }
    };
    side(x + r, y, x + w - r, y);
    turn(x + w - r, y + r, -Math.PI / 2);
    side(x + w, y + r, x + w, y + h - r);
    turn(x + w - r, y + h - r, 0);
    side(x + w - r, y + h, x + r, y + h);
    turn(x + r, y + h - r, Math.PI / 2);
    side(x, y + h - r, x, y + r);
    turn(x + r, y + r, Math.PI);
    return out;
  };
  /** An arrowhead on a line, which moves along it slowly. */
  const heads = (points: readonly Point[], colour: string, shift: number, alpha: number): void => {
    if (scale < 0.6) return;
    const n = points.length;
    const at = 2 + Math.floor(((((s.sec * 0.035 + shift) % 1) + 1) % 1) * (n - 4));
    const [p, q] = [points[at - 1], points[at + 1]];
    if (!p || !q) return;
    const g = Math.atan2(q[1] - p[1], q[0] - p[0]);
    c.beginPath();
    for (const turn of [2.65, -2.65]) {
      c.moveTo(p[0], p[1]);
      c.lineTo(p[0] + Math.cos(g + turn) * 3.4, p[1] + Math.sin(g + turn) * 3.4);
    }
    // it comes and goes softly at the ends
    stroke(colour, 0.8, alpha * clamp(Math.min(at, n - at) / 9));
  };

  c.lineCap = 'round';
  c.lineJoin = 'round';
  // ------------------------------------------------------------------------------------------------ the physical world
  const far = 1 - clamp(a * 1.35);
  if (far > 0.003) {
    c.save();
    c.globalAlpha = 1;
    const cap = grownAt(ago);
    const right = along(horizonAt(ago));
    const h = HEIGHTS.map((v) => Math.min(v, cap));
    const top = COLUMNS.map((x, i): Point => [x, up(h[i]!)]).filter(([x]) => x <= right + 1);
    const last = top.at(-1)!;
    c.beginPath();
    line(top.map(world));
    for (let x = last[0]; x >= LEFT; x -= 8) c.lineTo(...world([x, FOOT]));
    c.lineTo(...world([LEFT, FOOT]));
    c.closePath();
    c.globalAlpha = (inks.dark ? 0.06 : 0.05) * far;
    c.fillStyle = inks.ink;
    c.fill();
    c.globalAlpha = 1;
    // the flow inside it follows its shape
    const levels = scale < 0.6 ? [0.25, 0.5, 0.75] : [0.12, 0.27, 0.42, 0.56, 0.69, 0.81, 0.915];
    levels.forEach((f, k) => {
      const run = COLUMNS.flatMap((x, i): Point[] => {
        if (x > right || x < LEFT + 2) return [];
        const low = FOOT - up(Math.min(SOFT[i]!, cap));
        return [world([x, Math.max(FOOT - low * f, up(h[i]!) + 2.2)])];
      });
      if (run.length < 8) return;
      c.beginPath();
      line(run);
      stroke(inks.stream, 0.7, far);
      heads(run, inks.stream, k * 0.29, far);
    });
    c.beginPath();
    line(top.map(world));
    c.lineTo(...world([last[0], FOOT]));
    stroke(inks.ink, 1, far);
    // its bands
    if (scale > 0.6) {
      for (let l = 1; l < 5; l++) {
        if (cap < l + 0.05) continue;
        const own = COLUMNS.filter((x, i) => h[i]! > l + 0.01 && x <= right);
        if (own.length < 3) continue;
        c.beginPath();
        line(own.map((x) => world([x, up(l)])));
        c.setLineDash([0.4, 3.4]);
        stroke(inks.rule, 0.9, far);
        c.setLineDash([]);
      }
    }
    if (right < along(LARGEST) - 3) {
      c.beginPath();
      line([[right, 112] as Point, [right, FOOT] as Point].map(world));
      c.setLineDash([3, 3]);
      stroke(inks.muted, 0.8, far);
      c.setLineDash([]);
      write('as far as light has reached', world([right - 5, 122]), {
        ...{ font: italic(10), colour: inks.muted, align: 'right', alpha: far },
      });
    }
    // where matter means something: a mesh ties the summit to the mind
    if (minds > 0.01) {
      const [l, r] = SUMMIT;
      const low = SKY[1] + SKY[3];
      const n = scale < 0.6 ? 5 : 9;
      const curves = scale < 0.6 ? 3 : 6;
      c.beginPath();
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1);
        line([[mix(l, r, u), up(5)] as Point, [mix(126, 264, u), low + 5] as Point].map(world));
      }
      stroke(inks.ink, 0.6, far * minds * 0.75);
      c.beginPath();
      for (let i = 0; i < curves; i++) {
        const dip = mix(up(5) + 40, low + 12, i / (curves - 1));
        const curve = Array.from({ length: 17 }, (_, k): Point => {
          const t = k / 16;
          const q = (p0: number, p1: number, p2: number): number =>
            (1 - t) ** 2 * p0 + 2 * t * (1 - t) * p1 + t * t * p2;
          return world([q(118, mix(l, r, 0.5), 270), q(low, dip, low)]);
        });
        line(curve);
      }
      stroke(inks.mind, 0.6, far * minds * 0.8);
    }
    c.restore();
  }

  // ----------------------------------------------------------------------------------------------------------- the mind
  const whole = 1 - clamp(b * 1.5);
  if (whole > 0.003) {
    c.beginPath();
    line(box(places.mind, mix(6, 4, a)));
    c.closePath();
    if (minds > 0.01) {
      c.globalAlpha = (inks.dark ? 0.13 : 0.075) * minds * whole * mix(1, 0.72, a);
      c.fillStyle = inks.mind;
      c.fill();
      stroke(inks.mind, 1.1, minds * whole);
    }
    if (minds < 0.99) {
      // before there were any it is only the place for it
      c.setLineDash([0.4, 4]);
      stroke(inks.rule, 1, (1 - minds) * whole);
      c.setLineDash([]);
    }
    if (minds > 0.01 && (a > 0.01 || scale > 0.6)) {
      const nearer = clamp(a * 1.6 - 0.6);
      s.streams.forEach((points, i) => {
        // from outside only some of the flow is seen, or there would be no room between the lines
        const show = (i % 3 ? nearer : mix(0.75, 1, nearer)) * minds * whole;
        if (show < 0.01) return;
        const run = points.map((p) => bend(inside(places.mind, p)));
        c.beginPath();
        line(run);
        stroke(inks.mind, 0.8, 0.24 * show);
        if (i % 3 === 0) heads(run, inks.mind, i * 0.37, 0.5 * nearer * show);
      });
      // its subjects are points until there is room for their names
      for (const f of a < 0.75 ? s.fields : []) {
        if (f.id === 'mathematics' || ago > f.from) continue;
        // none of them stands in the name of the mind
        if (a < 0.25 && f.at[0] < 0.6 && f.at[1] < 0.36) continue;
        const p = bend(inside(places.mind, f.at));
        c.beginPath();
        c.arc(p[0], p[1], 1.25, 0, Math.PI * 2);
        c.globalAlpha = 0.75 * minds * whole * (1 - clamp(a * 2 - 0.5));
        c.fillStyle = inks.mind;
        c.fill();
        c.globalAlpha = 1;
      }
    }
  }
  // ------------------------------------------------------------------------------------------------------- mathematics
  {
    const { maths } = places;
    // the lines of the field do not run under the squared paper
    c.beginPath();
    line(box(maths, 3));
    c.closePath();
    if (minds > 0.01) {
      c.globalAlpha = minds;
      c.fillStyle = inks.paper;
      c.fill();
    }
    c.globalAlpha = (inks.dark ? 0.15 : 0.085) * minds * mix(1, 0.8, b);
    c.fillStyle = inks.maths;
    c.fill();
    if (minds > 0.01) stroke(inks.maths, 1.1, minds);
    if (minds < 0.99) {
      c.setLineDash([0.4, 4]);
      stroke(inks.rule, 1, 1 - minds);
      c.setLineDash([]);
    }
    if (minds > 0.01 && scale > 0.55) {
      const [x, y, w, h] = maths;
      const gap = mix(mix(7.4, 8.6, a), 13.08, b);
      c.beginPath();
      for (let u = gap; u < w - 1; u += gap) {
        const n = lens?.open ? 14 : 1;
        line(Array.from({ length: n + 1 }, (_, i) => bend([x + u, y + (h * i) / n])));
      }
      for (let v = gap; v < h - 1; v += gap) {
        const n = lens?.open ? 22 : 1;
        line(Array.from({ length: n + 1 }, (_, i) => bend([x + (w * i) / n, y + v])));
      }
      stroke(inks.maths, 0.45, 0.32 * minds);
    }
  }
  // the mathematics that matter obeys: one circle, and one line from it that becomes the frame of the physical world
  const rules = s.hot === 'rules' || s.with.has('rules');
  const { at, r } = circleIn(places, deep);
  const own = bend(at);
  {
    c.beginPath();
    c.arc(own[0], own[1], r, 0, Math.PI * 2);
    c.fillStyle = inks.paper;
    c.fill();
    if (rules) {
      c.globalAlpha = inks.dark ? 0.3 : 0.6;
      c.fillStyle = inks.hi;
      c.fill();
    }
    stroke(inks.maths, 1.15);
    c.beginPath();
    c.arc(own[0], own[1], r - mix(2.6, 3.4, b), 0, Math.PI * 2);
    stroke(inks.maths, 0.6);
    // inside it the lines of a field bend round a mass, which is one of the rules
    c.save();
    c.beginPath();
    c.arc(own[0], own[1], r - mix(2.6, 3.4, b) - 0.5, 0, Math.PI * 2);
    c.clip();
    c.beginPath();
    const n = b > 0.5 ? 9 : 5;
    for (let i = 0; i < n; i++) {
      const v = ((i + 0.5) / n) * 2 - 1;
      line(
        Array.from({ length: 13 }, (_, k): Point => {
          const u = (k / 12) * 2 - 1;
          return [
            own[0] + u * r,
            own[1] + (v - Math.sign(v || 1) * -0.34 * Math.exp(-u * u * 5) * (1 - Math.abs(v) * 0.6)) * r,
          ];
        }),
      );
    }
    stroke(inks.maths, 0.6, 0.55 * (1 - 0.75 * b));
    c.restore();
    c.beginPath();
    c.arc(own[0], own[1], mix(1.5, 2.6, b), 0, Math.PI * 2);
    c.fillStyle = inks.maths;
    c.globalAlpha = 1 - b;
    c.fill();
    c.globalAlpha = 1;
    // the line goes down to the corner where the two axes meet
    const corner = carried(SKY, places.mind, [LEFT, FOOT]);
    const low = mix(at[1], corner[1], 1);
    const x = mix(corner[0], FRAME[0] - 0.5, clamp(a * 3));
    const down = Array.from(
      { length: 24 },
      (_, i): Point => [
        x,
        mix(at[1] + 5, Math.min(low, mix(FOOT, FRAME[1] + FRAME[3] - 5, clamp(a * 3))), i / 23),
      ],
    );
    c.beginPath();
    line([
      bend([at[0] - r, at[1]]),
      bend([mix(at[0] - r, x, 0.5), at[1]]),
      bend([x + 5, at[1]]),
      bend([x + 1.4, at[1] + 1.4]),
      ...down.map(bend),
      ...(far > 0.003 ? Array.from({ length: 40 }, (_, i) => world([mix(LEFT, W - 5, i / 39), FOOT])) : []),
    ]);
    stroke(inks.maths, rules ? 2.3 : 1.3);
    if (a > 0.5) {
      // it leads out of here, to the physical world
      const y = FRAME[1] + FRAME[3] - 4;
      c.beginPath();
      line([
        [x - 3, y - 5],
        [x, y],
        [x + 3, y - 5],
      ]);
      stroke(inks.maths, 1.3, clamp(a * 2 - 1) * (1 - (lens?.open ?? 0)));
    }
    if (far > 0.003) {
      const tip = world([W - 4, FOOT]);
      c.beginPath();
      line([[tip[0] - 5, tip[1] - 2.7], tip, [tip[0] - 5, tip[1] + 2.7]]);
      stroke(inks.maths, 1.3, far);
    }
  }

  // ---------------------------------------------------------------------------------------------- where the reader is
  const here = (p: Point, k = 1, alpha = 1): void => {
    const breath = 1 + 0.07 * Math.sin(s.sec * 2);
    c.globalAlpha = (inks.dark ? 0.34 : 0.75) * alpha;
    c.fillStyle = inks.hi;
    c.beginPath();
    c.arc(p[0], p[1], 6.6 * k * breath * thin, 0, Math.PI * 2);
    c.fill();
    stroke(inks.dark ? inks.hi : inks.ink, 0.9, alpha);
    c.beginPath();
    c.arc(p[0], p[1], 2.1 * k * thin, 0, Math.PI * 2);
    c.fillStyle = inks.dark ? inks.hi : inks.ink;
    c.globalAlpha = alpha;
    c.fill();
    c.globalAlpha = 1;
  };
  const shut = 1 - (lens?.open ?? 0) * 0.85;
  if (far > 0.003) {
    const x = along(s.size);
    // it stands in matter wherever matter of this size can be
    const i = Math.round((clamp(x, LEFT, COLUMNS.at(-1)!) - LEFT) / 2);
    const high = s.level > 5 ? s.level : Math.min(s.level, Math.min(HEIGHTS[i]!, grownAt(ago)) - 0.12);
    const p = world([x, up(high)]);
    c.beginPath();
    line([[p[0], p[1] + 7], world([x, FOOT])]);
    c.setLineDash([1.6, 2.2]);
    stroke(inks.ink, 0.8, far * shut);
    c.setLineDash([]);
    here(p, 1, far * shut);
    // and on the axis of scale
    const foot = world([x, FOOT]);
    c.beginPath();
    c.moveTo(foot[0], foot[1] + 1.6);
    c.lineTo(foot[0] - 4.4, foot[1] + 9);
    c.lineTo(foot[0] + 4.4, foot[1] + 9);
    c.closePath();
    c.globalAlpha = far;
    c.fillStyle = inks.hi;
    c.fill();
    stroke(inks.ink, 0.9, far);
  }
  // -------------------------------------------------------------------------------------------------------- the names
  const quiet = (id: string): number => (lens && s.hot !== id ? 1 - lens.open : 1);
  if (far > 0.003) {
    for (const t of TYPES) {
      const there = clamp((deepOf(t.from) - deepOf(ago)) * 8 + 0.6);
      if (there < 0.02) continue;
      const p = world([along(t.size), up(t.level)]);
      const show = there * far;
      const on = s.hot === t.id;
      const mine = s.with.has(t.id);
      if (!mine || lens?.open) {
        c.beginPath();
        c.arc(p[0], p[1], (on ? 3 : 2) * thin, 0, Math.PI * 2);
        c.fillStyle = inks.ink;
        c.globalAlpha = show * (lens ? 1 - lens.open : 1);
        c.fill();
        c.globalAlpha = 1;
      }
      const gap = mine ? 10.5 : 6;
      const lines = t.name.split('\n');
      const name = {
        font: caps(12),
        colour: inks.ink,
        alpha: show * quiet(''),
        on: on || mine,
        space: 0.35,
        over: t.level < heightAt(along(t.size)) - 0.5 ? inMatter : inks.paper,
      };
      lines.forEach((text, k) => {
        const y = p[1] + 3.6 - (lines.length - 1 - k) * 11.5;
        if (t.side === 'above') write(text, [p[0], p[1] - (mine ? 10 : 6)], { ...name, align: 'center' });
        else if (t.side === 'left') write(text, [p[0] - gap, y], { ...name, align: 'right' });
        else write(text, [p[0] + gap, y - (lines.length - 1) * 1.6], name);
      });
    }
    const [cx, cy] = world([LEFT, 97]);
    write('Complexity', [cx + 7, cy], {
      font: caps(11.5),
      colour: inks.muted,
      alpha: far * quiet(''),
      space: 0.4,
    });
    const gloss = { font: italic(10), colour: inks.muted, alpha: far * quiet('') };
    write('how organised', [cx + 7, cy + 11], gloss);
    write('a thing is', [cx + 7, cy + 21.5], gloss);
    // the bands, from the foot up, along the axis that they are the marks of
    ['matter', 'molecules', 'life', 'brains'].forEach((name, i) => {
      const grown = clamp((grownAt(ago) - i - 1) * 3);
      if (grown < 0.02) return;
      const [px, py] = world([LEFT, up(i + 1.5)]);
      write(name, [px + 7, py + 3], { ...gloss, alpha: gloss.alpha * grown });
      const mark = world([LEFT, up(i + 1)]);
      c.beginPath();
      line([mark, [mark[0] + 4, mark[1]]]);
      stroke(inks.maths, 0.9, far * grown);
    });
    if (minds > 0.01) {
      const [tx, ty] = world([W - 7, 94]);
      const there = { align: 'right', alpha: far * minds * quiet('') } as const;
      write('Culture', [tx, ty], { ...there, font: caps(11.5), colour: inks.muted, space: 0.4 });
      write('matter', [tx, ty + 10.5], { ...there, font: italic(10), colour: inks.muted });
      write('that means', [tx, ty + 20.5], { ...there, font: italic(10), colour: inks.muted });
    }
    if (scale > 0.6) {
      // a mark for every hundred thousand times
      c.beginPath();
      for (let n = -30; n <= 25; n += 5) {
        const [px, py] = world([along(n), FOOT]);
        line([
          [px, py],
          [px, py + 2.4],
        ]);
      }
      stroke(inks.muted, 0.8, far);
    }
    // the axis of scale
    const y = FOOT + 13;
    for (const [size, align, x] of [
      [SMALLEST, 'left', LEFT - 7],
      [0, 'center', along(0)],
      [26, 'right', W - 4],
    ] as const) {
      const tick = world([along(size), FOOT]);
      c.beginPath();
      line([tick, [tick[0], tick[1] + 3.5]]);
      stroke(inks.ink, 0.9, far);
      const [px, py] = a ? world([x, y]) : [x, y];
      const clear = Math.abs(along(s.size) - along(size)) < (size ? 22 : 15) ? 0.25 : 1;
      if (size) power(size, [px, py], align, far * clear * quiet(''));
      else
        write('1 m', [px, py], {
          font: `400 10px ${SMALL}`,
          colour: inks.ink,
          align: 'center',
          alpha: far * clear * quiet(''),
        });
    }
    const [sx, sy] = world([52, y]);
    const busy = Math.abs(along(s.size) - 105) < 60 ? 0.3 : 1;
    write('Scale', [sx, sy], {
      font: caps(11.5),
      colour: inks.muted,
      alpha: far * busy * quiet(''),
      space: 0.4,
    });
    write('size of a thing', [sx + 5 + long('Scale', caps(11.5), 0.4), sy], {
      font: italic(10),
      colour: inks.muted,
      alpha: far * busy * quiet(''),
    });
  }
  function power(n: number, [x, y]: Point, align: 'left' | 'right', alpha: number): void {
    const [big, little] = [`400 10px ${SMALL}`, `400 7.4px ${SMALL}`];
    const raised = String(n).replace('-', '−');
    c.font = big;
    const [ten, unit] = [c.measureText('10').width, c.measureText(' m').width];
    c.font = little;
    const w = c.measureText(raised).width;
    const l = align === 'left' ? x : x - ten - w - unit;
    write('10', [l, y], { font: big, colour: inks.ink, alpha });
    write(raised, [l + ten + 0.4, y - 3.6], { font: little, colour: inks.ink, alpha });
    write(' m', [l + ten + w + 0.6, y], { font: big, colour: inks.ink, alpha });
  }
  // the mind names itself while it is the sky, and once inside its name stands over the frame
  const [mx, my] = places.mind;
  const sky = (1 - clamp(a * 3)) * quiet('');
  if (sky > 0.01) {
    const colour = minds > 0.5 ? inks.mind : inks.muted;
    const next = mx + 15 + long('Mind', caps(12), 0.35);
    write('Mind', [mx + 9, my + 15], {
      font: caps(12),
      colour,
      alpha: sky,
      over: inMind,
      on: s.hot === 'mind',
      space: 0.35,
    });
    write('what is felt and thought', [next, my + 15], {
      font: italic(10),
      colour,
      alpha: sky * minds,
      over: inMind,
    });
    write('no mind yet', [next, my + 15], { font: italic(10), colour, alpha: sky * (1 - minds) });
  }
  if (a > 0.3 && whole > 0.01)
    for (const f of s.fields) {
      if (f.id === 'mathematics' || ago > f.from) continue;
      const p = bend(inside(places.mind, f.at));
      write(f.name, [p[0], p[1] + 4], {
        ...{ font: caps(12), colour: inks.mind, align: 'center', space: 0.35, over: inMind },
        ...{ alpha: clamp(a * 2 - 1) * whole * quiet(''), on: s.hot === f.id || s.with.has(f.id) },
      });
    }
  {
    const show = (1 - clamp(b * 3)) * quiet('') * minds;
    const on = s.hot === 'mathematics' || (a > 0.5 && s.with.has('mathematics'));
    const tx = own[0] + r + 6;
    if (show > 0.01) {
      const mid = lens ? own[1] : at[1];
      write('Mathematics', [tx, mid - 0.6], {
        font: caps(12),
        colour: inks.maths,
        alpha: show,
        over: squared,
        on,
        space: 0.35,
      });
      write('what has to be so', [tx, mid + 10.6], {
        font: italic(10),
        colour: inks.maths,
        alpha: show,
        over: squared,
      });
    }
    if (b > 0.3) {
      const inner = clamp(b * 2 - 1) * quiet('');
      for (const f of s.subjects) {
        if (ago > f.from) continue;
        const p = bend(inside(places.maths, f.at));
        const mine = s.with.has(f.id) || s.hot === f.id;
        const parts = f.name.split('\n');
        parts.forEach((t, i) => {
          write(t, [p[0], p[1] + 4 + i * 11.5 - (parts.length - 1) * 5.7], {
            ...{
              font: caps(11.5),
              colour: inks.maths,
              align: 'center',
              alpha: inner * minds,
              over: squared,
              on: mine,
              space: 0.3,
            },
          });
        });
      }
      const [ox, oy] = own;
      write('Physics', [ox, oy - 3], {
        font: caps(11),
        colour: inks.maths,
        align: 'center',
        alpha: inner,
        space: 0.3,
        on: rules,
      });
      write('mathematics', [ox, oy + 9], {
        font: caps(11),
        colour: inks.maths,
        align: 'center',
        alpha: inner,
        space: 0.3,
        on: rules,
      });
      write('what matter obeys', [ox, oy + r + 13], {
        font: italic(10),
        colour: inks.maths,
        align: 'center',
        alpha: inner,
        over: squared,
      });
    }
  }
  if (words < 1 && minds > 0.5) {
    // where there is no room for a name a dot stands for it, and the one that the reader is with is marked
    const show = (1 - words) * clamp(a * 2 - 1);
    for (const [names, place, part, colour] of [
      [s.fields, places.mind, 1 - clamp(b * 2), inks.mind],
      [s.subjects, places.maths, clamp(b * 2 - 1), inks.maths],
    ] as const)
      for (const f of names) {
        if (show * part < 0.01 || ago > f.from || f.id === 'mathematics') continue;
        const p = bend(inside(place, f.at));
        if (s.with.has(f.id)) {
          here(p, 1.1, show * part);
          continue;
        }
        c.beginPath();
        c.arc(p[0], p[1], 1.5 * thin, 0, Math.PI * 2);
        c.globalAlpha = show * part * 0.8;
        c.fillStyle = colour;
        c.fill();
        c.globalAlpha = 1;
      }
  }
  if (s.thought && minds > 0.5) {
    const { thought } = s;
    // where mathematics is moved to when it is small, the reader goes with it
    const p =
      thought.maths && (b > 0.5 || a < 0.5)
        ? inside(
            places.maths,
            b > 0.5 ? thought.maths : [mix(0.62, 0.95, thought.maths[0]), mix(0.2, 0.85, thought.maths[1])],
          )
        : inside(places.mind, thought.at);
    here(bend(p), a < 0.5 ? 0.85 : 1, shut * (b > 0.5 && !thought.maths ? 0 : 1));
  }
}

/** The line of time at the foot, which is there whatever else the map shows. */
export function drawTime(c: CanvasRenderingContext2D, s: Scene): void {
  const { inks, ago } = s;
  const { thin, line, stroke, write } = penOn(c, s);
  const [l, r_, y] = [LEFT, W - 11, H - 17];
  const n = SHEETS.length - 1;
  const x = (d: number): number => mix(r_, l, d / n);
  c.beginPath();
  line([[l, y] as Point, [r_, y] as Point]);
  stroke(inks.muted, 1);
  c.beginPath();
  for (let i = 0; i <= n; i++)
    line([[x(i), y - (i % n ? 2.4 : 4)] as Point, [x(i), y + (i % n ? 2.4 : 4)] as Point]);
  stroke(inks.muted, 0.9);
  const now = x(deepOf(ago));
  // what has been until then
  c.beginPath();
  line([[l, y] as Point, [now, y] as Point]);
  stroke(inks.ink, 1.5);
  c.beginPath();
  c.arc(now, y, 5.2 * thin, 0, Math.PI * 2);
  c.fillStyle = inks.hi;
  c.fill();
  stroke(inks.ink, 1);
  write('the Big Bang', [l - 7, H - 3], { font: italic(10), colour: inks.muted });
  write('today', [W - 4, H - 3], { font: italic(10), colour: inks.muted, align: 'right' });
  const near = SHEETS[Math.round(deepOf(ago))]!;
  if (near.ago && near.ago < 1.378e10)
    write(near.name, [clamp(now, 118, 246), H - 3], {
      font: italic(10),
      colour: inks.ink,
      align: 'center',
    });
}
