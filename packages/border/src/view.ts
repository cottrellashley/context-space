import { clamp, mix } from '@hkp/engine';
import tokens from '@hkp/look/tokens.json';
import {
  between,
  CLOSEST,
  fieldOf,
  fields,
  kept,
  type Look,
  type Point,
  type Subject,
  spots,
  subjects,
} from './mind.ts';
import { RuleMap } from './rule-map.ts';
import { CIRCLE, inCircle, isRule, ruleOf, ruleSpots } from './rules.ts';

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
export interface Size {
  readonly w: number;
  readonly h: number;
  /** The mind is above the universe and not beside it. */
  readonly phone: boolean;
}
/** Something that lies beside a subject, such as an idea that somebody had. */
export interface Note {
  readonly id: string;
  readonly name: string;
  readonly at: Point;
  /** The subject that it lies beside. */
  readonly by: string;
  /** How clearly it is there, from 0 to 1. */
  readonly strength: number;
  readonly chosen: boolean;
  /** Who and what held it, and since when. They are shown while it is chosen. */
  readonly held: readonly { readonly name: string; readonly year: number; to(): void }[];
}
/** A way through the mind. What is left out stays as it is. */
export interface Way {
  /** The field or subject that it is held on, or nothing for the whole mind. */
  readonly on: string | undefined;
  readonly at?: Point | undefined;
  readonly across?: number | undefined;
}
const smooth = (a: number, b: number, x: number): number => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const minus = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const on = (c: Point, r: number, a: number): Point => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];

/**
 * The view of the mind: where the reader looks, and the drawing of it. It knows nothing of the universe. What a reader
 * chooses is told to somebody else, who says where to go.
 */
export class MindView {
  look: Look = { x: 0, y: 0, m: 1 };
  readonly rules: RuleMap;
  /** The field or subject that the view is held on. */
  on: string | undefined;
  /** Told what the reader has chosen, or that they let go. They may also want to stand back and see the whole. */
  onchoose: ((id: string | undefined, far: boolean) => void) | undefined;
  readonly #c: CanvasRenderingContext2D;
  readonly #canvas: HTMLCanvasElement;
  #aim: Look = { x: 0, y: 0, m: 1 };
  #flight: { from: Look; to: Look; t: number; seconds: number } | undefined;
  #size: Size = { w: 1, h: 1, phone: false };
  #half: Point = [1, 1];
  /** How many pixels there are to one of the map, across and down, when all of it is on the page. */
  #scale: Point = [1, 1];
  #notes: readonly Note[] = [];
  readonly #still = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    this.#c = canvas.getContext('2d')!;
    this.rules = new RuleMap(this.#c);
  }
  set(size: Size): void {
    const { w, h } = size;
    this.#size = size;
    this.#half = [w / 2, h / 2];
    this.#scale = [(w / 2) * 0.86, (h / 2) * (size.phone ? 0.7 : 0.8)];
  }
  get #middle(): Point {
    // the words are at the top, so what is looked at stands a little below the middle
    const y = this.#half[1] * (this.#size.phone ? 1.14 : 1.03);
    // a rule stands between the words and what can be changed about it, with room for its name
    const { w, phone } = this.#size;
    const wide = this.#unit * this.look.m;
    // on a phone it is beside the words, because there is no room under them
    const x = phone
      ? w - wide - 22
      : Math.max(this.#half[0], Math.min((this.#left + w - 64) / 2, w - wide - 44));
    // the whole circle stands higher, for its names to clear the map
    const at = phone ? 54 + wide : this.#clear - (ruleOf(this.on) ? 22 : 62);
    const one = this.#inside * (ruleOf(this.on) ? 1 : 0);
    return [
      // the circle makes some room for the map as well
      mix(this.#half[0] + (phone ? 0 : (this.#left - 28) * 0.6 * this.#inside), x, one),
      mix(y, phone && !ruleOf(this.on) ? this.#clear - 50 : at, this.#inside),
    ];
  }
  /** The middle of what the words at the head and at the foot leave free. */
  #clear = 0;
  #top = 0;
  /** Where what can be changed about a rule begins. The map stands to the left of it. */
  #left = 0;
  /** From 0 to 1 as the reader goes in among the rules. */
  #inside = 0;
  room(top: number, foot: number, left: number): void {
    this.#top = top;
    this.#left = left;
    this.#clear = (top + this.#size.h - foot) / 2;
  }
  /** Half the width of the picture of a rule, when the whole mind is on the page. */
  get #unit(): number {
    return Math.min(...this.#scale) * (this.#size.phone ? 0.0112 : 0.0155);
  }
  readonly #put = (p: { readonly x: number; readonly y: number }): Point => {
    const [x, y] = this.#middle;
    const { look } = this;
    return [x + (p.x - look.x) * this.#scale[0] * look.m, y + (p.y - look.y) * this.#scale[1] * look.m];
  };
  /** Where the line to the universe leaves, if that is on the panel. */
  get edge(): Point | undefined {
    const own = ruleOf(this.on);
    if (own && !inCircle(own)) return undefined;
    const [x, y] = this.rules.edge(this.#put, this.#unit * this.look.m, this.on);
    const { w, h } = this.#size;
    // when the circle is wider than the panel, the line leaves from where the two meet
    const [right] = ruleOf(this.on) ? [x] : this.#put({ x: CIRCLE.at[0] + CIRCLE.wide[0], y: CIRCLE.at[1] });
    return right > 0 && y > 0 && x < w && y < h ? [Math.max(0, x), y] : undefined;
  }
  /** Whether it is on its way to somewhere. */
  get going(): boolean {
    return !!this.#flight;
  }

  // --------------------------------------------------------------------------------------------------------- the reader
  zoom(by: number, x: number, y: number): void {
    this.#flight = undefined;
    const a = this.#aim;
    const m = clamp(a.m / by, 1, CLOSEST);
    const [cx, cy] = this.#middle;
    const [sx, sy] = this.#scale;
    const k = 1 / a.m - 1 / m;
    // what is under the hand stays there
    this.#aim = kept({ m, x: a.x + ((x - cx) / sx) * k, y: a.y + ((y - cy) / sy) * k });
  }
  drag(dx: number, dy: number): void {
    this.#flight = undefined;
    const { m, x, y } = this.look;
    const [sx, sy] = this.#scale;
    this.look = kept({ m, x: x - dx / m / sx, y: y - dy / m / sy });
    this.#aim = kept({ ...this.look, m: this.#aim.m });
  }
  tap(x: number, y: number): void {
    this.onchoose?.(this.#nearest(x, y, 24), false);
  }
  /** One step back: from a subject to its field, and then to the whole mind. */
  back(): void {
    const at = this.on;
    const up =
      isRule(at) && at !== CIRCLE.id
        ? (ruleOf(at)!.of ?? (inCircle(ruleOf(at)!) ? CIRCLE.id : undefined))
        : undefined;
    this.onchoose?.(up ?? (at && (subjects.has(at) || isRule(at)) ? fieldOf(at)!.id : undefined), true);
  }
  /** Goes to a part of the map. It is there at once if nobody can see it. */
  go({ on, at, across }: Way, hidden = false): void {
    this.on = on !== undefined && spots.has(on) ? on : undefined;
    if (!at && across === undefined) return;
    const m = across === undefined ? this.#aim.m : 1 / across;
    const to = kept({ m, x: at?.[0] ?? this.#aim.x, y: at?.[1] ?? this.#aim.y });
    this.#aim = to;
    if (hidden || this.#still.matches) {
      this.look = to;
      this.#flight = undefined;
      return;
    }
    const from = this.look;
    const far = Math.hypot(to.x - from.x, to.y - from.y);
    const seconds = clamp(0.9 + 0.35 * Math.abs(Math.log(to.m / from.m)) + far * 0.5, 0.9, 2.8);
    this.#flight = { from, to, t: 0, seconds };
  }

  // --------------------------------------------------------------------------------------------------------- the beat
  step(dt: number): void {
    this.rules.step(dt);
    this.#inside += ((isRule(this.on) ? 1 : 0) - this.#inside) * (1 - Math.exp(-dt * 4));
    const F = this.#flight;
    if (F) {
      F.t = Math.min(1, F.t + dt / F.seconds);
      const u = F.t * F.t * (3 - 2 * F.t);
      const [sx, sy] = this.#scale;
      const off = Math.hypot((F.to.x - F.from.x) * sx, (F.to.y - F.from.y) * sy) * Math.min(F.from.m, F.to.m);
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
  /** What to say at the head of the panel. */
  get words(): { readonly name: string; readonly say: string } {
    const rule = this.on === CIRCLE.id ? CIRCLE : ruleOf(this.on);
    if (rule) return rule;
    const s = this.on && subjects.get(this.on);
    if (s) {
      const [first] = s.needs;
      return {
        name: s.name,
        say: first ? `It leans on ${subjects.get(first[0])!.name}: ${first[1]}.` : fieldOf(s.id)!.name,
      };
    }
    const f = this.on && fields.find((x) => x.id === this.on);
    return f
      ? { name: f.name, say: `${f.subjects.length} subjects.` }
      : { name: 'The mind', say: 'What people have worked out, by subject.' };
  }

  // ------------------------------------------------------------------------------------------------------- the drawing
  draw(o: { readonly dark: boolean; readonly dpr: number; readonly notes?: readonly Note[] }): Label[] {
    this.#notes = o.notes ?? [];
    const { w, h } = this.#size;
    const c = this.#c;
    const [pw, ph] = [Math.round(w * o.dpr), Math.round(h * o.dpr)];
    if (this.#canvas.width !== pw || this.#canvas.height !== ph)
      [this.#canvas.width, this.#canvas.height] = [pw, ph];
    c.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
    c.lineCap = c.lineJoin = 'round';
    const t = tokens[o.dark ? 'board' : 'paper'];
    c.globalAlpha = 1;
    c.fillStyle = t.paper;
    c.fillRect(0, 0, w, h);
    const labels: Label[] = [];
    this.#world(
      {
        ink: t.ink,
        line: t['sx-mind-line'],
        mind: t['th-mind'],
        maths: t['th-maths'],
        flat: t['th-maths-flat'],
        paper: t.paper,
        matter: t['th-ochre'],
        hi: t.hi,
        dark: o.dark,
      },
      labels,
    );
    return labels;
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
    c.fillStyle = pens[s.world];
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
    put: (p: { readonly x: number; readonly y: number }) => Point,
    thin: number,
    there: number,
  ): void {
    const c = this.#c;
    const strong = new Path2D();
    const weak = new Path2D();
    const at = this.on && subjects.has(this.on) ? this.on : undefined;
    for (const s of subjects.values()) {
      const b = spots.get(s.id)!;
      for (const [id] of s.needs) {
        const a = spots.get(id)!;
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

  /** Everything in the mind, from where the reader looks at it. */
  #world(pens: Pens, labels: Label[]): void {
    const { look } = this;
    const mid = this.#middle;
    const half = this.#half;
    const there = 1;
    const c = this.#c;
    const { m } = look;
    const put = this.#put;
    // the lines are drawn in pixels of the whole map, and not in its own measure
    const [ox, oy] = [look.x * this.#scale[0], look.y * this.#scale[1]];
    const at_ = (p: Point): Point => [mid[0] + (p[0] - ox) * m, mid[1] + (p[1] - oy) * m];
    const [ax, ay] = half;
    c.globalAlpha = there * (pens.dark ? 0.4 : 0.5);
    c.fillStyle = pens.mind;
    c.fillRect(0, 0, this.#size.w, this.#size.h);
    // the lines come in from the eye, and open out over the whole of it
    const E: Point = this.#size.phone ? [0, ay * 1.3] : [-ax * 1.25, 0];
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
    this.#squared(pens, put, m);
    this.#links(pens, put, 1, there * smooth(0.8, 2.4, m) * 0.5 + there * 0.3);

    const at = this.on;
    for (const f of fields) {
      const F = spots.get(f.id)!;
      const [fx, fy] = put(F);
      labels.push({
        key: `mind ${f.id}`,
        text: f.name,
        x: fx,
        y: fy - (F.r * this.#scale[1] + ay * 0.02) * m - 14,
        size: this.#size.phone ? 17 : 22,
        rank: m < 2 ? 80 : 50,
        to: () => this.onchoose?.(f.id, false),
      });
      for (const s of f.subjects) {
        const p = spots.get(s.id)!;
        const [px, py] = put(p);
        const pr = Math.max(2.6 * Math.min(1, m * 2), Math.min(this.#bulk * m, 54));
        if (px < -80 || py < -80 || px > this.#size.w + 80 || py > this.#size.h + 80) continue;
        this.#bead(pens, px, py, pr, s, 1, there, at === s.id);
        if (m > 1.7)
          labels.push({
            key: `mind ${s.id}`,
            text: s.name,
            x: px,
            y: py + pr + 15,
            size: at === s.id ? 20 : 15.5,
            rank: at === s.id ? 100 : 60 - s.name.length * 0.2,
            to: () => this.onchoose?.(s.id, false),
          });
        if (at === s.id && m > 5) this.#parts(pens, s, [px, py], pr, smooth(5, 8, m) * there, labels);
      }
    }
    const { ink, paper, maths: back, hi } = pens;
    labels.push(
      ...this.rules.draw(
        { ink, paper, back, hi },
        put,
        this.#unit * m,
        this.on,
        { ...this.#size, top: this.#top },
        (id) => this.onchoose?.(id, false),
      ),
    );
    this.#beside(pens, put, m, labels);
    c.globalAlpha = 1;
  }
  /** Mathematics is a map of its own inside the mind, on squared paper. */
  #squared(pens: Pens, put: (p: { readonly x: number; readonly y: number }) => Point, m: number): void {
    const c = this.#c;
    const { w, h } = this.#size;
    const [x, y] = put({ x: -0.2, y: -0.6 });
    const [ex, ey] = put({ x: 0.17, y: -0.375 });
    c.save();
    c.beginPath();
    c.ellipse(x, y, ex - x, ey - y, 0, 0, 7);
    c.globalAlpha = 1;
    c.fillStyle = pens.flat;
    c.fill();
    c.strokeStyle = pens.ink;
    c.lineWidth = 1;
    c.globalAlpha = 0.5;
    c.stroke();
    // the circle of the rules is in it, and reaches a little out of it towards the universe
    const [px, py] = put({ x: CIRCLE.at[0], y: CIRCLE.at[1] });
    const [qx, qy] = put({ x: CIRCLE.at[0] + CIRCLE.wide[0], y: CIRCLE.at[1] + CIRCLE.wide[1] });
    const circle = new Path2D();
    circle.ellipse(px, py, qx - px, qy - py, 0, 0, 7);
    c.globalAlpha = 1;
    c.fillStyle = pens.maths;
    c.fill(circle);
    circle.ellipse(x, y, ex - x, ey - y, 0, 0, 7);
    c.clip(circle);
    const gap = 11 * 2 ** (Math.log2(m) % 1);
    c.beginPath();
    for (let a = ((x % gap) + gap) % gap; a < w; a += gap) {
      c.moveTo(a, 0);
      c.lineTo(a, h);
    }
    for (let b = ((y % gap) + gap) % gap; b < h; b += gap) {
      c.moveTo(0, b);
      c.lineTo(w, b);
    }
    c.lineWidth = 0.7;
    c.globalAlpha = 0.12;
    c.stroke();
    c.restore();
  }
  /** How large a subject is when the whole mind is on the page. */
  get #bulk(): number {
    return Math.min(...this.#scale) * 0.0125;
  }

  /** What lies beside a subject, as a small open ring on a line from it. */
  #beside(
    pens: Pens,
    put: (p: { readonly x: number; readonly y: number }) => Point,
    m: number,
    labels: Label[],
  ): void {
    const c = this.#c;
    for (const n of this.#notes) {
      const [x, y] = put({ x: n.at[0], y: n.at[1] });
      const from = spots.get(n.by);
      const r = 5;
      c.globalAlpha = n.strength;
      c.strokeStyle = pens.ink;
      c.lineWidth = 1.1;
      if (from) {
        const [fx, fy] = put(from);
        const long = Math.hypot(fx - x, fy - y);
        // its own name is under the subject, and the line begins below that
        const start = Math.min(this.#bulk * m, 54) + 26;
        if (long > start + r) {
          c.beginPath();
          c.moveTo(fx + ((x - fx) * start) / long, fy + ((y - fy) * start) / long);
          c.lineTo(x + ((fx - x) * r) / long, y + ((fy - y) * r) / long);
          c.stroke();
        }
      }
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fillStyle = n.chosen ? pens.hi : pens.mind;
      c.fill();
      c.stroke();
      if (n.strength > 0.5)
        labels.push({
          key: `mind ${n.id}`,
          text: n.name,
          x,
          y: y + r + 15,
          size: n.chosen ? 18 : 16,
          rank: n.chosen ? 99 : 90,
          face: 'italic',
          to: () => this.onchoose?.(n.id, false),
        });
      if (n.chosen && m > 5) this.#holders(pens, n, x, y + r + 28, labels);
    }
  }

  /** Who held an idea, one below the other in the order of time, on a line down from it. */
  #holders(pens: Pens, n: Note, x: number, y: number, labels: Label[]): void {
    const c = this.#c;
    const small = this.#size.w < 480;
    const gap = small ? 23 : 31;
    const list = n.held.slice(0, small ? 4 : 7);
    c.beginPath();
    list.forEach((h, i) => {
      const at = y + gap * (i + 0.6);
      if (i === 0) c.moveTo(x - 70, y);
      c.lineTo(x - 70, at);
      labels.push({
        key: `held ${n.id} ${i}`,
        text: `${h.year < 1 ? `${1 - Math.floor(h.year)} BC` : Math.floor(h.year)}  ${h.name}`,
        x: x - 56,
        y: at,
        size: small ? 15 : 17,
        rank: 98 - i,
        align: 'left',
        to: h.to,
      });
    });
    c.strokeStyle = pens.ink;
    c.lineWidth = 1.1;
    c.stroke();
    list.forEach((_, i) => {
      c.beginPath();
      c.arc(x - 70, y + gap * (i + 0.6), 3.5, 0, 7);
      c.fillStyle = pens.ink;
      c.fill();
    });
  }

  /** What is in the chosen subject, round it. */
  #parts(pens: Pens, s: Subject, [x, y]: Point, r: number, there: number, labels: Label[]): void {
    const c = this.#c;
    const { w } = this.#size;
    const phone = w < 480;
    const n = s.parts.length;
    const line = new Path2D();
    s.parts.forEach(([name], i) => {
      const u = n > 1 ? i / (n - 1) : 0.5;
      // over the top of it, because its own name is under it
      const a = Math.PI * (1.08 + 0.84 * u);
      const dx = phone ? 118 : Math.min(215, this.#half[0] * 0.44);
      const dy = Math.min(150, this.#half[1] * 0.5);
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
    const { look } = this;
    const [cx, cy] = this.#middle;
    const [sx, sy] = this.#scale;
    const close = look.m > 1.7;
    const [ux, uy] = [look.x + (x - cx) / sx / look.m, look.y + (y - cy) / sy / look.m];
    if (Math.hypot((ux - CIRCLE.at[0]) / CIRCLE.wide[0], (uy - CIRCLE.at[1]) / CIRCLE.wide[1]) < 1) {
      const unit = this.#unit * look.m;
      if (unit < 8) return CIRCLE.id;
      return ruleSpots.find((r) => ruleOf(r.id) && Math.hypot(...minus(this.#put(r), [x, y])) < unit + 12)
        ?.id;
    }
    let best: string | undefined;
    let least = Number.POSITIVE_INFINITY;
    const near = (id: string, px: number, py: number, r: number): void => {
      const d = Math.hypot(cx + (px - look.x) * sx * look.m - x, cy + (py - look.y) * sy * look.m - y) - r;
      if (d < least) [best, least] = [id, d];
    };
    for (const p of spots.values())
      if (subjects.has(p.id) === close)
        near(p.id, p.x, p.y, (close ? this.#bulk : p.r * Math.min(sx, sy)) * look.m);
    for (const n of this.#notes) if (n.strength > 0.5) near(n.id, ...n.at, 5);
    return least < most ? best : undefined;
  }
}
interface Pens {
  readonly ink: string;
  readonly line: string;
  readonly mind: string;
  readonly maths: string;
  readonly flat: string;
  readonly paper: string;
  readonly matter: string;
  readonly hi: string;
  readonly dark: boolean;
}
