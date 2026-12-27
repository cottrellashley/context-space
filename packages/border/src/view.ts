import { clamp, mix } from '@hkp/engine';
import tokens from '@hkp/look/tokens.json';
import {
  between,
  CLOSEST,
  fieldOf,
  fields,
  kept,
  type Laid,
  type Look,
  layMind,
  type Point,
  type Subject,
  subjects,
} from './mind.ts';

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
const smooth = (a: number, b: number, x: number): number => {
  const u = clamp((x - a) / (b - a));
  return u * u * (3 - 2 * u);
};
const on = (c: Point, r: number, a: number): Point => [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];

/** The view of the mind: where the reader looks, what they have chosen, and the drawing of it. It knows nothing of the universe. */
export class MindView {
  look: Look = { x: 0, y: 0, m: 1 };
  /** The field or subject that the reader has chosen. */
  picked: string | undefined;
  /** Told when the reader has chosen something else, or let go. */
  onpick: ((id: string | undefined) => void) | undefined;
  readonly #c: CanvasRenderingContext2D;
  readonly #canvas: HTMLCanvasElement;
  #aim: Look = { x: 0, y: 0, m: 1 };
  #flight: { from: Look; to: Look; t: number; seconds: number } | undefined;
  #size: Size = { w: 1, h: 1, phone: false };
  #laid: Laid = layMind(1, 1);
  #half: readonly [number, number] = [1, 1];
  readonly #still = matchMedia('(prefers-reduced-motion: reduce)');

  constructor(canvas: HTMLCanvasElement) {
    this.#canvas = canvas;
    this.#c = canvas.getContext('2d')!;
  }
  set(size: Size): void {
    const { w, h } = size;
    if (w === this.#size.w && h === this.#size.h) return;
    this.#size = size;
    const was = this.#half;
    const spot = (): Point | undefined => {
      const p = this.#laid.subjects.get(this.picked ?? '') ?? this.#laid.fields.get(this.picked ?? '');
      return p && [p.x, p.y];
    };
    const old = spot();
    this.#half = [w / 2, h / 2];
    this.#laid = layMind(w * 0.5 * 0.86, h * 0.5 * (size.phone ? 0.7 : 0.8));
    // everything has moved a little with the size of the panel, and the view goes with it
    const now = spot();
    const [kx, ky] = [this.#half[0] / was[0], this.#half[1] / was[1]];
    const moved = (l: Look): Look =>
      kept(
        old && now
          ? { m: l.m, x: l.x + now[0] - old[0], y: l.y + now[1] - old[1] }
          : { m: l.m, x: l.x * kx, y: l.y * ky },
        ...this.#half,
      );
    this.look = moved(this.look);
    this.#aim = moved(this.#aim);
    if (this.#flight)
      this.#flight = { ...this.#flight, from: moved(this.#flight.from), to: moved(this.#flight.to) };
  }
  get #middle(): Point {
    // the words are at the top, so what is looked at stands a little below the middle
    return [this.#half[0], this.#half[1] * (this.#size.phone ? 1.14 : 1.03)];
  }

  // --------------------------------------------------------------------------------------------------------- the reader
  zoom(by: number, x: number, y: number): void {
    this.#flight = undefined;
    const a = this.#aim;
    const m = clamp(a.m / by, 1, CLOSEST);
    const [cx, cy] = this.#middle;
    // what is under the hand stays there
    this.#aim = kept(
      { m, x: a.x + (x - cx) * (1 / a.m - 1 / m), y: a.y + (y - cy) * (1 / a.m - 1 / m) },
      ...this.#half,
    );
  }
  drag(dx: number, dy: number): void {
    this.#flight = undefined;
    const { m } = this.look;
    this.look = kept({ m, x: this.look.x - dx / m, y: this.look.y - dy / m }, ...this.#half);
    this.#aim = kept({ ...this.look, m: this.#aim.m }, ...this.#half);
  }
  tap(x: number, y: number): void {
    this.choose(this.#nearest(x, y, 24));
  }
  /** One step back: from a subject to its field, and then to the whole mind. */
  back(): void {
    const at = this.picked;
    this.choose(at && subjects.has(at) ? fieldOf(at)!.id : undefined, true);
  }
  /** A choice of the reader's. To choose nothing lets go, and stays where it is unless they want to stand back. */
  choose(id: string | undefined, far = false): void {
    if (id !== undefined || far) this.visit(id);
    else this.picked = undefined;
    this.onpick?.(this.picked);
  }
  /** Goes to a field or a subject, or to where the whole mind is on the page. */
  visit(id: string | undefined): void {
    const f = id === undefined ? undefined : this.#laid.fields.get(id);
    const s = id === undefined ? undefined : this.#laid.subjects.get(id);
    this.picked = f || s ? id : undefined;
    const small = Math.min(...this.#half);
    const m = s ? 10 : f ? clamp((small * 0.6) / f.r, 2.4, 6) : 1;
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
  step(dt: number): void {
    const F = this.#flight;
    if (F) {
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
  /** What to say at the head of the panel. */
  get words(): { readonly name: string; readonly say: string } {
    const s = this.picked && subjects.get(this.picked);
    if (s) {
      const [first] = s.needs;
      return {
        name: s.name,
        say: first ? `It leans on ${subjects.get(first[0])!.name}: ${first[1]}.` : fieldOf(s.id)!.name,
      };
    }
    const f = this.picked && fields.find((x) => x.id === this.picked);
    return f
      ? { name: f.name, say: `${f.subjects.length} subjects.` }
      : { name: 'The mind', say: 'What people have worked out, by subject.' };
  }

  // ------------------------------------------------------------------------------------------------------- the drawing
  draw(o: { readonly dark: boolean; readonly dpr: number }): Label[] {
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

  /** Everything in the mind, from where the reader looks at it. */
  #world(pens: Pens, labels: Label[]): void {
    const { look } = this;
    const laid = this.#laid;
    const mid = this.#middle;
    const half = this.#half;
    const there = 1;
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
        size: this.#size.phone ? 17 : 22,
        rank: m < 2 ? 80 : 50,
        to: () => this.visit(f.id),
      });
      for (const s of f.subjects) {
        const p = laid.subjects.get(s.id)!;
        const [px, py] = put(p);
        const pr = Math.max(2.6 * Math.min(1, m * 2), Math.min(p.r * m, 54));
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
    const { m, x: lx, y: ly } = this.look;
    const [cx, cy] = this.#middle;
    const spots = [...(m > 1.7 ? this.#laid.subjects : this.#laid.fields).values()];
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
  readonly line: string;
  readonly mind: string;
  readonly maths: string;
  readonly matter: string;
  readonly hi: string;
  readonly dark: boolean;
}
