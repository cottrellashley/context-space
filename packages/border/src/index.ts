import { clamp, mix } from '@hkp/engine';
import { drawEye, living } from '@hkp/eye';
import tokens from '@hkp/look/tokens.json';
import { type Layout, layOut, type Point } from './layout.ts';
import {
  between,
  CLOSEST,
  type Field,
  fieldOf,
  fields,
  kept,
  type Laid,
  type Look,
  layMind,
  type Subject,
  subjects,
} from './mind.ts';

export { type Layout, layOut } from './layout.ts';
export { type Field, fieldOf, fields, type Subject, subjects } from './mind.ts';

/** How large the whole universe is today, in metres: the same ball that the sky draws. */
export const EDGE = 14160 * 3.0856776e22;
/** A name on the page. The universe draws them, so that all names look alike and none covers another. */
export interface Label {
  readonly key: string;
  readonly text: string;
  readonly x: number;
  readonly y: number;
  readonly size: number;
  readonly rank: number;
  readonly face?: 'caps' | 'italic';
  readonly align?: 'center' | 'left' | 'right';
  readonly to?: () => void;
}
export interface Page {
  readonly w: number;
  readonly h: number;
  readonly phone: boolean;
  readonly focal: number;
  /** The middle of what is not covered by a page beside the world. */
  readonly mid: Point;
  readonly right: number;
  readonly bottom: number;
}
/** Where the reader is: in the universe, outside both worlds, on the way through the eye, or in the mind. */
export type Where = 'universe' | 'outside' | 'eye' | 'mind';

const smooth = (a: number, b: number, x: number): number => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const on = (c: Point, r: number, a: number): Point => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
/** The universe is on the left of the eye, so that is where it looks. */
const SIDE = 1.3;
/** How many times its size from the whole view the shape still has when its line first shows. */
const FIRST = 2.4;
const LINES = 11;

/**
 * The border between the worlds. Zooming out of the universe comes to it by itself, because the shape is as large as
 * the universe in it. One number, `through`, is the rest of the way: 0 outside, 1 before the eye, 2 in the mind.
 */
export class Border {
  /** The furthest that the reader can go from the universe: where the whole shape is on the page. */
  far = 4e27;
  through = 0;
  want = 0;
  look: Look = { x: 0, y: 0, m: 1 };
  /** The field or subject that the reader has chosen. */
  picked: string | undefined;
  readonly canvas = document.createElement('canvas');
  readonly #c = this.canvas.getContext('2d')!;
  #aim: Look = { x: 0, y: 0, m: 1 };
  #flight: { from: Look; to: Look; t: number; seconds: number } | undefined;
  #page: Page = { w: 1, h: 1, phone: false, focal: 1, mid: [0, 0], right: 0, bottom: 0 };
  #lay: Layout = layOut({ x: 0, y: 0, w: 1, h: 1 });
  #full: Laid = layMind(1, 1);
  #small: Laid = layMind(1, 1);
  #half: readonly [number, number] = [1, 1];
  /** How large the ball of the universe is on the page, in pixels. */
  #ball = Number.POSITIVE_INFINITY;
  #cruise = false;
  /** A sheet that nobody sees, for asking where the lids are. */
  readonly #aside = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext(
    '2d',
  )!;
  #rest: { readonly turn: number; readonly at: readonly [Point, Point] } | undefined;
  #sec = 0;
  readonly #still = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(under: Element) {
    this.canvas.id = 'border';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
    under.after(this.canvas);
  }

  set(p: Page): void {
    this.#page = p;
    const w = p.w - p.right;
    // where the words above take one line more, they are given it
    const top = p.phone ? (w < 350 ? 112 : 92) : w < 1000 ? 126 : 92;
    // what stands at the foot: the date and the line of time, or a page
    const foot = p.phone ? Math.max(p.bottom + 8, 176) : 96;
    const side = p.phone ? 10 : 22;
    // the tab of the page beside it keeps the right edge, while there is no page
    const tab = p.right || p.bottom ? side : 40;
    this.#lay = layOut({ x: side, y: top, w: w - side - tab, h: Math.max(120, p.h - top - foot) });
    const { ball, end } = this.#lay;
    this.far = EDGE * Math.hypot(p.focal / ball, 1);
    const was = this.#half;
    this.#half = [w / 2, p.h / 2];
    const spot = (): Point | undefined => {
      const p = this.#full.subjects.get(this.picked ?? '') ?? this.#full.fields.get(this.picked ?? '');
      return p && [p.x, p.y];
    };
    const old = spot();
    this.#full = layMind(w * 0.5 * 0.86, p.h * 0.5 * (p.phone ? 0.82 : 0.8));
    // everything in the mind has moved a little with the size of the page, and the view goes with it
    const [kx, ky] = [this.#half[0] / was[0], this.#half[1] / was[1]];
    const now = spot();
    const moved = (l: Look): Look =>
      old && now
        ? { m: l.m, x: l.x + now[0] - old[0], y: l.y + now[1] - old[1] }
        : { m: l.m, x: l.x * kx, y: l.y * ky };
    this.look = moved(this.look);
    this.#aim = moved(this.#aim);
    if (this.#flight)
      this.#flight = { ...this.#flight, from: moved(this.#flight.from), to: moved(this.#flight.to) };
    this.#small = layMind(end * 0.86, end * 0.86);
    this.look = kept(this.look, ...this.#half);
    this.#aim = kept(this.#aim, ...this.#half);
  }

  get where(): Where {
    if (this.through > 1.96) return 'mind';
    if (this.through > 0.02) return 'eye';
    return this.#near > 0.6 ? 'outside' : 'universe';
  }
  /** How nearly the whole shape is on the page, from 0 to 1. */
  get #near(): number {
    return smooth(Math.log(FIRST), 0.02, Math.log(this.#scale));
  }
  get #scale(): number {
    return Math.max(1, this.#ball / this.#lay.ball);
  }
  /** Whether anything of the universe can be seen. */
  get hides(): boolean {
    return this.through > 0.62;
  }
  /** How plainly the universe is seen while the reader goes to the eye. */
  get fade(): number {
    return 1 - smooth(0.12, 0.6, this.through);
  }
  /** Whether time should wait. */
  get crossing(): boolean {
    return this.through > 0.02;
  }
  /** Where the middle of the universe is on the page. */
  get mid(): Point {
    const { mid } = this.#page;
    const { universe } = this.#lay;
    const k = this.#near;
    const at: Point = [mix(mid[0], universe[0], k), mix(mid[1], universe[1], k)];
    return this.through > 0 ? this.#put(universe) : at;
  }
  /** How far off the eye should be for the universe to stay in its place in the shape. */
  high(high: number): number {
    if (this.through <= 0) return high;
    const r = this.#lay.ball * this.#camera().s;
    return EDGE * Math.max(1.12, Math.hypot(this.#page.focal / r, 1));
  }

  // --------------------------------------------------------------------------------------------------------- the reader
  /** A turn of the wheel or a pinch. Says whether it was for this border and not for the universe. */
  zoom(by: number, x: number, y: number): boolean {
    this.#cruise = false;
    this.#flight = undefined;
    const step = -Math.log(by);
    if (this.through >= 2 && this.want >= 2) {
      const a = this.#aim;
      if (step < 0 && a.m <= 1.001) {
        this.want = Math.max(0, 2 + step * 0.55);
        return true;
      }
      const m = clamp(a.m / by, 1, CLOSEST);
      const [cx, cy] = this.#middle;
      // what is under the hand stays there
      this.#aim = kept(
        { m, x: a.x + (x - cx) * (1 / a.m - 1 / m), y: a.y + (y - cy) * (1 / a.m - 1 / m) },
        ...this.#half,
      );
      if (step < 0 && m < 1.6) this.picked = undefined;
      return true;
    }
    if (this.want > 0 || this.through > 0) {
      this.want = clamp(this.want + step * 0.55, 0, 2);
      return true;
    }
    if (step > 0 && this.where === 'outside' && !this.#toUniverse(x, y)) {
      this.want = Math.min(2, step * 0.55);
      return true;
    }
    return false;
  }
  #toUniverse(x: number, y: number): boolean {
    const { universe, mind, gate } = this.#lay;
    const d = (p: Point): number => Math.hypot(x - p[0], y - p[1]);
    return d(universe) < Math.min(d(mind), d(gate) * 1.4);
  }
  drag(dx: number, dy: number): boolean {
    if (this.through < 0.05) return false;
    if (this.through < 2) return true;
    this.#flight = undefined;
    this.look = kept(
      { ...this.look, x: this.look.x - dx / this.look.m, y: this.look.y - dy / this.look.m },
      ...this.#half,
    );
    this.#aim = { ...this.look, m: this.#aim.m };
    this.#aim = kept(this.#aim, ...this.#half);
    return true;
  }
  /** A touch. Says what to do about it: nothing here, it was taken, or the reader wants the universe. */
  tap(x: number, y: number): 'no' | 'taken' | 'universe' {
    if (this.through >= 1.96) {
      const near = this.#nearest(x, y, 30);
      if (near) this.visit(near);
      return 'taken';
    }
    if (this.through > 0.02) return 'taken';
    if (this.where !== 'outside') return 'no';
    const { universe, mind, gate, end, r } = this.#lay;
    const d = (p: Point): number => Math.hypot(x - p[0], y - p[1]);
    if (d(gate) < r || d(mind) < end) {
      this.enter();
      return 'taken';
    }
    return d(universe) < end ? 'universe' : 'no';
  }
  /** Goes through the eye. */
  enter(): void {
    this.want = 2;
    this.#cruise = true;
    if (this.#still.matches) this.through = 2;
  }
  /** Comes back out, as far as the whole shape. */
  leave(): void {
    if (this.want === 0 && this.through === 0) return;
    this.want = 0;
    this.picked = undefined;
    this.#flight = undefined;
    this.#cruise = true;
    if (this.#still.matches) this.through = 0;
  }
  /** One step back: from a subject to its field, to the whole mind, and then out. Says whether there was one. */
  back(): boolean {
    if (this.want < 2) return false;
    const at = this.picked;
    if (at && subjects.has(at)) this.visit(fieldOf(at)!.id);
    else if (at || this.#aim.m > 1.2) this.visit(undefined);
    else this.leave();
    return true;
  }
  /** Goes to a field or a subject, or to where the whole mind is on the page. */
  visit(id: string | undefined): void {
    if (this.want < 2) this.enter();
    const f = id === undefined ? undefined : this.#full.fields.get(id);
    const s = id === undefined ? undefined : this.#full.subjects.get(id);
    this.picked = f || s ? id : undefined;
    const small = Math.min(...this.#half);
    const m = s ? 9 : f ? clamp((small * 0.62) / f.r, 2.4, 5) : 1;
    const to = kept({ m, x: (s ?? f)?.x ?? 0, y: (s ?? f)?.y ?? 0 }, ...this.#half);
    const far = Math.hypot(to.x - this.look.x, to.y - this.look.y) / this.#half[0];
    this.#flight = {
      from: { ...this.look },
      to,
      t: 0,
      seconds: this.#still.matches
        ? 0.001
        : clamp(0.9 + 0.35 * Math.abs(Math.log(m / this.look.m)) + far * 0.5, 0.9, 2.4),
    };
    this.#aim = to;
  }

  // --------------------------------------------------------------------------------------------------------- the beat
  /** Moves on. `high` is how far the reader is from the middle of the universe. */
  step(dt: number, high: number): void {
    this.#sec += dt;
    this.#ball =
      high > EDGE * 1.02
        ? (this.#page.focal * EDGE) / Math.sqrt(high * high - EDGE * EDGE)
        : Number.POSITIVE_INFINITY;
    const left = this.want - this.through;
    if (Math.abs(left) > 4e-3) {
      const most = (this.#cruise ? 0.62 : 1.6) * dt;
      this.through += clamp(left * (1 - Math.exp(-dt * (this.#cruise ? 3.2 : 7))), -most, most);
    } else {
      this.through = this.want;
      this.#cruise = false;
    }
    if (this.through < 1) this.look = this.#aim = { x: 0, y: 0, m: 1 };
    const F = this.#flight;
    if (F) {
      if (this.through < 1.9) return;
      F.t = Math.min(1, F.t + dt / F.seconds);
      const u = F.t * F.t * (3 - 2 * F.t);
      const off = Math.hypot(F.to.x - F.from.x, F.to.y - F.from.y) * Math.min(F.from.m, F.to.m);
      // far apart and both close: it stands back a little on the way, so that the way is seen
      const dip = Math.max(0, Math.log(off / (this.#half[0] * 1.1)));
      const l = between(F.from, F.to, u);
      this.look =
        dip > 0
          ? {
              m: Math.max(1, F.from.m * (F.to.m / F.from.m) ** u * Math.exp(-dip * Math.sin(Math.PI * F.t))),
              x: mix(F.from.x, F.to.x, u),
              y: mix(F.from.y, F.to.y, u),
            }
          : l;
      if (F.t >= 1) {
        this.#aim = F.to;
        this.#flight = undefined;
      }
      return;
    }
    const k = 1 - Math.exp(-dt * 10);
    this.look = {
      m: this.look.m * (this.#aim.m / this.look.m) ** k,
      x: mix(this.look.x, this.#aim.x, k),
      y: mix(this.look.y, this.#aim.y, k),
    };
  }
  /** What to say at the head of the page, when it is not for the universe to say. */
  get words(): { readonly name: string; readonly say: string; readonly touch?: string } | undefined {
    const where = this.where;
    if (where === 'universe') return undefined;
    if (where === 'mind') {
      const s = this.picked && subjects.get(this.picked);
      if (s) {
        const [first] = s.needs;
        return {
          name: s.name,
          say: first ? `It leans on ${subjects.get(first[0])!.name}: ${first[1]}.` : fieldOf(s.id)!.name,
        };
      }
      const f = this.picked && fields.find((x) => x.id === this.picked);
      if (f)
        return { name: f.name, say: `${f.subjects.length} subjects. A line joins one to what it leans on.` };
      return {
        name: 'The mind',
        say: 'What people have worked out, by subject. Touch a name to come closer.',
      };
    }
    if (where === 'eye') return { name: this.want > 0 ? 'The mind' : 'Two worlds', say: '' };
    return {
      name: 'Two worlds',
      say: 'The universe is at one end and the mind is at the other. Touch either one to go in.',
    };
  }

  // ------------------------------------------------------------------------------------------------------- the drawing
  get #middle(): Point {
    const { w, h, right, bottom } = this.#page;
    return [(w - right) / 2, (h - bottom) / 2 + (bottom ? 34 : 0)];
  }
  /** From the whole shape to the page: how large it is, and where the eye has gone. */
  #camera(): { s: number; x: number; y: number } {
    const { eye, universe } = this.#lay;
    if (this.through <= 0) {
      const s = this.#scale;
      const [mx, my] = this.mid;
      return { s, x: mx - universe[0] * s, y: my - universe[1] * s };
    }
    const s = this.#eyeSize / this.#lay.r;
    const k = smooth(0, 0.9, this.through);
    const [cx, cy] = this.#middle;
    return { s, x: mix(eye[0], cx, k) - eye[0] * s, y: mix(eye[1], cy, k) - eye[1] * s };
  }
  #put(p: Point): Point {
    const { s, x, y } = this.#camera();
    return [x + p[0] * s, y + p[1] * s];
  }
  /** How large the eyeball is on the page. In the end its pupil is larger than the page. */
  get #eyeSize(): number {
    const { w, h } = this.#page;
    const before = Math.min(w, h) * 0.36;
    const after = Math.hypot(w, h) * 0.5 * 6.2;
    const t = this.through;
    return t < 1
      ? this.#lay.r * (before / this.#lay.r) ** (t * t * (3 - 2 * t) * 0.6 + t * 0.4)
      : before * (after / before) ** (t - 1);
  }

  draw(o: { readonly dark: boolean; readonly dpr: number }): Label[] {
    const { w, h } = this.#page;
    const show = this.through > 0 || this.#scale < FIRST;
    this.canvas.hidden = !show;
    if (!show) return [];
    const c = this.#c;
    const [pw, ph] = [Math.round(w * o.dpr), Math.round(h * o.dpr)];
    if (this.canvas.width !== pw || this.canvas.height !== ph)
      [this.canvas.width, this.canvas.height] = [pw, ph];
    c.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    c.lineCap = c.lineJoin = 'round';
    const t = tokens[o.dark ? 'board' : 'paper'];
    const pens: Pens = {
      ink: t.ink,
      paper: t.paper,
      line: t['sx-mind-line'],
      flow: t['rule-2'],
      mind: t['th-mind'],
      maths: t['th-maths'],
      hi: t.hi,
      dark: o.dark,
    };
    const labels: Label[] = [];
    if (this.through < 2) this.#shape(pens, o.dpr, labels);
    else {
      c.fillStyle = pens.paper;
      c.fillRect(0, 0, w, h);
      this.#mind(pens, this.#full, this.#middle, this.look, 1, labels, this.#half);
    }
    return labels;
  }

  #shape(pens: Pens, dpr: number, labels: Label[]): void {
    const c = this.#c;
    const L = this.#lay;
    const { s, x, y } = this.#camera();
    const { w, h } = this.#page;
    const gone = smooth(0.35, 0.85, this.through);
    const there = smooth(FIRST, FIRST * 0.72, s) * (this.through > 0 ? 1 : 1) || (this.through > 0 ? 1 : 0);
    const turn = SIDE * (1 - smooth(0.15, 1, this.through));
    const at: Point = [x + L.eye[0] * s, y + L.eye[1] * s];
    const r = L.r * s;
    c.globalAlpha = 1;
    if (gone > 0) {
      c.globalAlpha = gone;
      c.fillStyle = pens.paper;
      c.fillRect(0, 0, w, h);
    }
    const plain = (1 - gone) * there;
    if (plain > 0.01) {
      c.save();
      c.globalAlpha = plain;
      c.setTransform(dpr * s, 0, 0, dpr * s, dpr * x, dpr * y);
      this.#ends(pens, s, plain, this.#lids(turn));
      c.restore();
    }
    // the eye lies along the join, and comes upright as the reader comes to face it
    const lie = L.along * (1 - smooth(0.2, 0.95, this.through));
    c.save();
    c.globalAlpha = there;
    c.translate(...at);
    c.rotate(lie);
    const hollow = smooth(0.75, 1.25, this.through);
    const { pupil } = drawEye(c, {
      x: 0,
      y: 0,
      r,
      turn,
      ...(!this.#still.matches && this.through < 0.02 && living(this.#sec)),
      hollow,
      page: [w, h],
      pens: {
        ink: pens.ink,
        paper: pens.paper,
        // on the blackboard the line is too pale for something so small
        iris: pens.dark ? '#a88cf5' : pens.line,
        black: pens.dark ? '#0a0d0c' : pens.ink,
        light: pens.dark ? pens.ink : pens.paper,
      },
    });
    if (hollow > 0) {
      c.save();
      c.globalAlpha = hollow;
      c.beginPath();
      c.ellipse(pupil.x, pupil.y, pupil.rx, pupil.ry, 0, 0, 7);
      c.clip();
      c.fillStyle = pens.paper;
      c.fillRect(pupil.x - pupil.rx, pupil.y - pupil.ry, pupil.rx * 2, pupil.ry * 2);
      const k = Math.min(1, pupil.ry / (Math.hypot(w, h) * 0.5));
      this.#mind(pens, this.#full, [pupil.x, pupil.y], { x: 0, y: 0, m: k }, hollow, [], this.#half);
      c.restore();
    }
    c.restore();
    if (this.through <= 0 && this.#near > 0.5) {
      const size = this.#page.phone ? 17 : 21;
      const { universe: U, mind: M, end, stacked } = L;
      const go = (): void => this.enter();
      labels.push(
        stacked
          ? {
              key: 'end u',
              text: 'The universe',
              x: U[0] + end * 0.78,
              y: U[1] - end * 0.8,
              size,
              rank: 90,
              align: 'left',
            }
          : { key: 'end u', text: 'The universe', x: U[0], y: U[1] + end + 24, size, rank: 90 },
        stacked
          ? {
              key: 'end m',
              text: 'The mind',
              x: M[0] - end * 0.78,
              y: M[1] + end * 0.8,
              size,
              rank: 90,
              align: 'right',
              to: go,
            }
          : { key: 'end m', text: 'The mind', x: M[0], y: M[1] + end + 24, size, rank: 90, to: go },
      );
      if (!stacked && end > 190)
        for (const [id, p] of this.#small.fields)
          labels.push({
            key: `end ${id}`,
            text: fieldOf(id)!.name,
            x: M[0] + p.x,
            y: M[1] + p.y - p.r - 11,
            size: 14,
            rank: 40,
            to: () => this.visit(id),
          });
    }
  }

  /** Where the lids end at the front of the eye when it is open and still, for the outline to run into. In parts of the ball. */
  #lids(turn: number): readonly [Point, Point] {
    if (this.#rest?.turn !== turn) {
      const { upper, lower } = drawEye(this.#aside, {
        ...{ x: 0, y: 0, r: 100, turn },
        pens: { ink: '#000', paper: '#fff', iris: '#000' },
      });
      const first = (l: readonly Point[]): Point => {
        const p = l.reduce((a, b) => (b[0] < a[0] ? b : a), [Number.POSITIVE_INFINITY, 0] as Point);
        return [p[0] / 100, p[1] / 100];
      };
      this.#rest = { turn, at: [first(upper), first(lower)] };
    }
    return this.#rest.at;
  }
  /** Both ends and the lines that run through them, in the measures of the whole view. */
  #ends(pens: Pens, s: number, plain: number, front: readonly [Point, Point]): void {
    const c = this.#c;
    const L = this.#lay;
    const { universe: U, mind: M, end: R, eye: E, r } = L;
    const thin = 1 / s;
    const d: Point = [Math.cos(L.along), Math.sin(L.along)];
    /** The side of the join that is up for the eye. */
    const n: Point = [d[1], -d[0]];
    const from = (along: number, up: number): Point => [
      E[0] + d[0] * along * r + n[0] * up * r,
      E[1] + d[1] * along * r + n[1] * up * r,
    ];
    const outline = (C: Point, side: number): Path2D => {
      const p = new Path2D();
      const phi = Math.atan2(E[1] - C[1], E[0] - C[0]);
      const open = L.stacked ? 0.5 : 0.56;
      const ups = (a: number): number => (on(C, R, a)[0] - E[0]) * n[0] + (on(C, R, a)[1] - E[1]) * n[1];
      const first = ups(phi + open) > ups(phi - open) ? 1 : -1;
      const lids: readonly [Point, Point] =
        side < 0
          ? [from(front[0][0], -front[0][1]), from(front[1][0], -front[1][1])]
          : [from(-0.36, 0.2), from(-0.36, -0.12)];
      const reach = (P: Point, Q: Point, a: number, w: number): [Point, Point] => {
        const l = Math.hypot(P[0] - Q[0], P[1] - Q[1]) * 0.42;
        return [
          [P[0] + d[0] * side * l, P[1] + d[1] * side * l],
          // along the edge of the end, toward the eye
          [Q[0] + Math.sin(a) * w * l, Q[1] - Math.cos(a) * w * l],
        ];
      };
      const [a, b] = [phi + first * open, phi - first * open];
      const [A, B] = [on(C, R, a), on(C, R, b)];
      const [p1, q1] = reach(lids[0], A, a, first);
      p.moveTo(...lids[0]);
      p.bezierCurveTo(...p1, ...q1, ...A);
      p.arc(...C, R, a, b, first < 0);
      const [p2, q2] = reach(lids[1], B, b, -first);
      p.bezierCurveTo(...q2, ...p2, ...lids[1]);
      return p;
    };
    const left = outline(U, -1);
    const right = outline(M, 1);
    // the mind is on paper of its own
    c.fillStyle = pens.paper;
    c.fill(right);
    c.globalAlpha = plain * (pens.dark ? 0.4 : 0.5);
    c.fillStyle = pens.mind;
    c.fill(right);
    c.globalAlpha = plain;

    // the lines gather from the whole of the universe, run into the pupil, and open out again behind it
    const to = Math.atan2(E[1] - U[1], E[0] - U[0]);
    const flow = new Path2D();
    const pupil = from(-0.72, 0);
    for (let k = 0; k < LINES; k++) {
      const f = (k / (LINES - 1)) * 2 - 1;
      const a = to + f * 1.15 * (L.stacked ? -1 : -1);
      const P = on(U, L.ball * 1.0, a);
      const Q = on(U, L.ball * 1.0 + R * 0.2, to + f * -0.72);
      flow.moveTo(...P);
      flow.bezierCurveTo(...Q, ...from(-1.7, f * 0.34), pupil[0], pupil[1]);
    }
    c.save();
    c.clip(left);
    c.lineWidth = thin;
    c.strokeStyle = pens.flow;
    c.stroke(flow);
    c.restore();
    const out = new Path2D();
    const root = from(-0.34, 0.03);
    const away = Math.atan2(M[1] - E[1], M[0] - E[0]);
    for (let k = 0; k < LINES + 4; k++) {
      const f = (k / (LINES + 3)) * 2 - 1;
      const T = on(M, R, away + f * 2.25);
      out.moveTo(...root);
      out.bezierCurveTo(
        ...from(0.4, f * -0.4),
        ...on(M, R * 0.45, away + Math.PI * 0.98 * Math.sign(f || 1) * Math.abs(f) ** 0.6),
        ...T,
      );
    }
    c.save();
    c.clip(right);
    c.lineWidth = thin;
    c.globalAlpha = plain * 0.38;
    c.strokeStyle = pens.line;
    c.stroke(out);
    c.globalAlpha = plain;
    const { fields: F, subjects: S } = this.#small;
    this.#links(pens, { fields: F, subjects: S }, (p) => [M[0] + p.x, M[1] + p.y], thin, plain * 0.55);
    for (const p of S.values())
      this.#bead(pens, M[0] + p.x, M[1] + p.y, Math.max(2.4, p.r * 0.95), subjects.get(p.id)!, thin, plain);
    c.restore();

    // shade on the side that is away from the light, in strokes that lie one way
    c.lineWidth = 0.85 * thin;
    c.strokeStyle = pens.ink;
    c.globalAlpha = plain * 0.6;
    for (const [C, edge] of [
      [U, left],
      [M, right],
    ] as const) {
      const shade = new Path2D();
      for (let a = -0.42; a < 1.95; a += 4.4 / R) {
        const k = Math.sin(((a + 0.42) / 2.37) * Math.PI) ** 0.8;
        const P = on(C, R, a);
        const l = R * 0.13 * k * (0.86 + 0.14 * Math.sin(a * 91));
        if (l < 1.5 || Math.hypot(P[0] - E[0], P[1] - E[1]) < r * 1.5) continue;
        shade.moveTo(...P);
        shade.quadraticCurveTo(P[0] - l * 0.5, P[1] - l * 0.2, P[0] - l * 0.86, P[1] - l * 0.52);
      }
      c.save();
      c.clip(edge);
      c.stroke(shade);
      c.restore();
    }
    c.globalAlpha = plain;
    c.lineWidth = 2.1 * thin;
    c.stroke(left);
    c.stroke(right);
  }

  #bead(
    pens: Pens,
    x: number,
    y: number,
    r: number,
    s: Subject,
    thin: number,
    there: number,
    chosen = false,
  ): void {
    const c = this.#c;
    c.globalAlpha = there;
    if (chosen) {
      c.fillStyle = pens.hi;
      c.beginPath();
      c.arc(x, y, r + Math.max(4, r * 0.28), 0, 7);
      c.fill();
    }
    c.beginPath();
    c.arc(x, y, r, 0, 7);
    c.fillStyle = s.maths ? pens.maths : pens.mind;
    c.fill();
    if (r > 6) {
      c.save();
      c.clip();
      c.beginPath();
      // the same strokes as the shade of a globe
      const gap = Math.max(2.6, r * 0.11);
      for (let q = -r; q < r; q += gap) {
        const a = r * 0.12 + (q * q) / (r * 2.4);
        c.moveTo(x + a + q * 0.25, y + q + r * 0.5);
        c.quadraticCurveTo(x + r * 0.6, y + q + r * 0.36, x + r * 1.1, y + q - r * 0.05);
      }
      c.lineWidth = 0.8 * thin;
      c.strokeStyle = pens.ink;
      c.globalAlpha = there * 0.6;
      c.stroke();
      c.restore();
      c.beginPath();
      c.arc(x, y, r, 0, 7);
    }
    c.globalAlpha = there;
    c.lineWidth = (r > 6 ? 1.6 : 1.1) * thin;
    c.strokeStyle = pens.ink;
    c.stroke();
  }

  /** A line from each subject to what it leans on. Those of the chosen one are plain, and the rest faint. */
  #links(
    pens: Pens,
    laid: Laid,
    put: (p: { readonly x: number; readonly y: number }) => Point,
    thin: number,
    there: number,
  ): void {
    const c = this.#c;
    const strong = new Path2D();
    const weak = new Path2D();
    const at = this.picked && subjects.has(this.picked) ? this.picked : undefined;
    for (const s of subjects.values()) {
      const b = laid.subjects.get(s.id)!;
      for (const [id] of s.needs) {
        const a = laid.subjects.get(id)!;
        const [x0, y0] = put(a);
        const [x1, y1] = put(b);
        const p = at && (s.id === at || id === at) ? strong : weak;
        p.moveTo(x0, y0);
        p.quadraticCurveTo((x0 + x1) / 2 + (y1 - y0) * 0.12, (y0 + y1) / 2 - (x1 - x0) * 0.12, x1, y1);
      }
    }
    c.strokeStyle = pens.line;
    c.lineWidth = thin;
    c.globalAlpha = there * (at ? 0.35 : 0.8);
    c.stroke(weak);
    c.lineWidth = 1.7 * thin;
    c.globalAlpha = Math.min(1, there * 1.6);
    c.stroke(strong);
  }

  /** The world of the mind, as large as the page or inside the pupil. */
  #mind(
    pens: Pens,
    laid: Laid,
    mid: Point,
    look: Look,
    there: number,
    labels: Label[],
    half: readonly [number, number],
  ): void {
    const c = this.#c;
    const { m } = look;
    const put = (p: { readonly x: number; readonly y: number }): Point => [
      mid[0] + (p.x - look.x) * m,
      mid[1] + (p.y - look.y) * m,
    ];
    const at_ = (p: Point): Point => put({ x: p[0], y: p[1] });
    const [ax, ay] = half;
    c.globalAlpha = there * (pens.dark ? 0.4 : 0.5);
    c.fillStyle = pens.mind;
    c.fillRect(-this.#page.w, -this.#page.h, this.#page.w * 3, this.#page.h * 3);
    // the lines come in from the eye, and open out over the whole of it
    const E: Point = this.#lay.stacked ? [-ax * 0.62, -ay * 1.12] : [-ax * 1.08, ay * 0.6];
    const flow = new Path2D();
    const away = Math.atan2(-E[1], -E[0]);
    for (let k = 0; k < 17; k++) {
      const f = k / 8 - 1;
      const far = Math.hypot(ax, ay) * 2.3;
      const a = away + f * 0.95;
      flow.moveTo(...at_(E));
      flow.bezierCurveTo(
        ...at_(on(E, far * 0.2, away + f * 1.5)),
        ...at_(on(E, far * 0.55, a - f * 0.1)),
        ...at_(on(E, far, a)),
      );
    }
    c.globalAlpha = there * 0.3;
    c.strokeStyle = pens.line;
    c.lineWidth = 1;
    c.stroke(flow);
    this.#links(pens, laid, put, 1, there * smooth(0.8, 2.4, m) * 0.5 + there * 0.3);

    const at = this.picked;
    for (const f of fields) {
      const F = laid.fields.get(f.id)!;
      const [fx, fy] = put(F);
      labels.push({
        key: `mind ${f.id}`,
        text: f.name,
        x: fx,
        y: fy - (F.r + ay * 0.02) * m - 14,
        size: this.#page.phone ? 17 : 22,
        rank: m < 2 ? 80 : 50,
        to: () => this.visit(f.id),
      });
      for (const s of f.subjects) {
        const p = laid.subjects.get(s.id)!;
        const [px, py] = put(p);
        const pr = Math.max(2.6 * Math.min(1, m * 2), Math.min(p.r * m, 54));
        if (px < -80 || py < -80 || px > this.#page.w + 80 || py > this.#page.h + 80) continue;
        this.#bead(pens, px, py, pr, s, 1, there, at === s.id);
        if (m > 1.7)
          labels.push({
            key: `mind ${s.id}`,
            text: s.name,
            x: px,
            y: py + pr + 15,
            size: at === s.id ? 20 : 15.5,
            rank: at === s.id ? 100 : 60 - s.name.length * 0.2,
            to: () => this.visit(s.id),
          });
        if (at === s.id && m > 5) this.#parts(pens, s, [px, py], pr, smooth(5, 8, m) * there, labels);
      }
    }
    c.globalAlpha = 1;
  }

  /** What is in the chosen subject, round it. */
  #parts(pens: Pens, s: Subject, [x, y]: Point, r: number, there: number, labels: Label[]): void {
    const c = this.#c;
    const { phone } = this.#page;
    const n = s.parts.length;
    const line = new Path2D();
    s.parts.forEach(([name], i) => {
      const u = n > 1 ? i / (n - 1) : 0.5;
      // over the top of it, because its own name is under it
      const a = Math.PI * (1.08 + 0.84 * u);
      const dx = phone ? 118 : Math.min(215, this.#half[0] * 0.44);
      const dy = this.#page.bottom ? 84 : 150;
      const p: Point = [x + Math.cos(a) * dx, y + Math.sin(a) * dy * (phone && i % 2 ? 0.72 : 1)];
      const k = (r + 6) / Math.hypot(p[0] - x, p[1] - y);
      line.moveTo(mix(x, p[0], k), mix(y, p[1], k));
      line.lineTo(mix(x, p[0], 0.9), mix(y, p[1], 0.9) + 6);
      if (there > 0.5)
        labels.push({
          key: `part ${s.id} ${i}`,
          text: name,
          x: p[0],
          y: p[1] - 5,
          size: phone ? 15 : 17,
          rank: 95,
          face: 'italic',
        });
    });
    c.globalAlpha = there;
    c.strokeStyle = pens.ink;
    c.lineWidth = 1.1;
    c.stroke(line);
  }
  /** The field or subject nearest to a touch. */
  #nearest(x: number, y: number, most: number): string | undefined {
    const { m, x: lx, y: ly } = this.look;
    const [cx, cy] = this.#middle;
    const spots = [...(m > 1.7 ? this.#full.subjects : this.#full.fields).values()];
    let best: string | undefined;
    let least = Number.POSITIVE_INFINITY;
    for (const p of spots) {
      const d = Math.hypot(cx + (p.x - lx) * m - x, cy + (p.y - ly) * m - y) - p.r * m;
      if (d < least) [best, least] = [p.id, d];
    }
    return least < most ? best : undefined;
  }
}
interface Pens {
  readonly ink: string;
  readonly paper: string;
  readonly line: string;
  readonly flow: string;
  readonly mind: string;
  readonly maths: string;
  readonly hi: string;
  readonly dark: boolean;
}

export type { Field as MindField };
