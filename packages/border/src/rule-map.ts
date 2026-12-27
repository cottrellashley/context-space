import { clamp, mix } from '@hkp/engine';
import {
  CIRCLE,
  Cloud,
  type Knobs,
  left,
  Orbit,
  type Rule,
  ruleOf,
  ruleSpots,
  rules,
  stringAt,
  Threads,
  TRUE,
} from './rules.ts';
import type { Label } from './view.ts';

export interface RulePens {
  readonly ink: string;
  readonly paper: string;
  /** The colour of mathematics. */
  readonly back: string;
  readonly hi: string;
}
type Put = (p: { readonly x: number; readonly y: number }) => readonly [number, number];
/** A power as it is written: 2, or 2.4. */
export const said = (power: number): string => String(Number(power.toFixed(1)));
const placed = new Map(ruleSpots.map((s) => [s.id, s]));

/**
 * The circle on the map of the mind with the rules in it. Every picture runs by the rule as it is set now, however far off
 * it is seen from. To change it here changes nothing in the universe.
 */
export class RuleMap {
  knobs: Knobs = TRUE;
  readonly threads = new Threads();
  readonly orbit = new Orbit();
  readonly cloud = new Cloud();
  readonly #c: CanvasRenderingContext2D;
  #sec = 0;
  constructor(c: CanvasRenderingContext2D) {
    this.#c = c;
  }
  step(dt: number): void {
    this.#sec += dt;
    this.threads.step(dt, this.knobs);
    this.orbit.step(dt, this.knobs);
    this.cloud.step(dt);
  }
  /** `unit` is half the width of a picture in pixels, as the map is seen now. */
  draw(
    pens: RulePens,
    put: Put,
    unit: number,
    on: string | undefined,
    size: { readonly w: number; readonly h: number; readonly top: number },
    choose: (id: string) => void,
  ): Label[] {
    const c = this.#c;
    const labels: Label[] = [];
    const [x, y] = put({ x: CIRCLE.at[0], y: CIRCLE.at[1] });
    const [ex, ey] = put({ x: CIRCLE.at[0] + CIRCLE.wide[0], y: CIRCLE.at[1] + CIRCLE.wide[1] });
    c.beginPath();
    c.ellipse(x, y, ex - x, ey - y, 0, 0, 7);
    c.globalAlpha = 1;
    c.strokeStyle = pens.ink;
    c.lineWidth = on === CIRCLE.id ? 2.6 : 1.8;
    c.stroke();
    if (unit < 24)
      labels.push({
        key: CIRCLE.id,
        text: CIRCLE.name,
        x,
        y: ey + 15,
        size: on === CIRCLE.id ? 19 : 15.5,
        rank: on === CIRCLE.id ? 99 : 74,
        to: () => choose(CIRCLE.id),
      });
    // from each case up to the rule that it is one of
    c.save();
    // not behind the words, when one of the rules is close
    c.beginPath();
    c.rect(0, unit > 34 ? size.top : 0, size.w, size.h);
    c.clip();
    c.lineWidth = 1.2;
    c.globalAlpha = 0.75;
    c.beginPath();
    for (const r of rules) {
      const up = placed.get(r.of ?? '');
      if (!up) continue;
      const [x0, y0] = put(placed.get(r.id)!);
      const [x1, y1] = put(up);
      const under = y1 + unit + (unit > 34 ? 62 : unit > 13 ? 26 : 2);
      const over = y0 - unit - 3;
      if (over < under) continue;
      c.moveTo(x0, over);
      c.bezierCurveTo(x0, mix(over, under, 0.5), x1, mix(over, under, 0.5), x1, under);
    }
    // and from the mathematics outside the circle to what is written with it
    for (const r of rules) {
      if (!r.uses) continue;
      const [x0, y0] = put(placed.get(r.id)!);
      const [x1, y1] = put(placed.get(r.uses)!);
      c.moveTo(x0 + unit + 3, y0);
      c.lineTo(x1 - unit - 3, y1);
    }
    c.stroke();
    c.restore();
    for (const r of rules) {
      const [px, py] = put(placed.get(r.id)!);
      if (px < -unit * 2 || py < -unit * 2 || px > size.w + unit * 2 || py > size.h + unit * 2) continue;
      this.#frame(pens, px, py, unit, r);
      if (unit < 13) continue;
      const mine = r.id === on;
      labels.push({
        key: r.id,
        text: r.name,
        x: px,
        y: py + unit + (unit > 34 ? 19 : 13),
        size: mine ? 21 : unit > 34 ? 18 : 15.5,
        rank: mine ? 100 : r.of ? 90 : 92,
        to: () => choose(r.id),
      });
      if (r.formula && unit > 34) this.#formula(pens, r.formula, px, py + unit + 49);
    }
    c.globalAlpha = 1;
    return labels;
  }
  /** Where a line to the universe leaves: the side of the chosen picture, or else of the circle. */
  edge(put: Put, unit: number, on: string | undefined): readonly [number, number] {
    const r = ruleOf(on);
    if (r) {
      const [x, y] = put(placed.get(r.id)!);
      return [x - unit, y];
    }
    return put({ x: CIRCLE.at[0] - CIRCLE.wide[0], y: CIRCLE.at[1] });
  }

  /** The formula, with the power as the reader has set it. */
  #formula(pens: RulePens, front: string, x: number, y: number): void {
    const c = this.#c;
    const [big, small] = ['italic 400 21px "TS Small", serif', 'italic 400 14px "TS Small", serif'];
    const [a, b] = [`${front} / r`, said(this.knobs.power)];
    c.font = big;
    const wide = c.measureText(a).width;
    c.font = small;
    const start = x - (wide + c.measureText(b).width + 1) / 2;
    c.textAlign = 'left';
    c.textBaseline = 'alphabetic';
    c.lineWidth = 4.4;
    c.strokeStyle = pens.back;
    c.fillStyle = pens.ink;
    c.globalAlpha = 1;
    for (const [text, font, tx, ty] of [
      [a, big, start, y],
      [b, small, start + wide + 1, y - 8],
    ] as const) {
      c.font = font;
      c.strokeText(text, tx, ty);
      c.fillText(text, tx, ty);
    }
  }
  /** Each picture has a round frame, and is drawn from -1 to 1 inside it. */
  #frame(pens: RulePens, x: number, y: number, R: number, r: Rule): void {
    const c = this.#c;
    c.save();
    c.globalAlpha = 1;
    c.beginPath();
    c.arc(x, y, R, 0, 7);
    c.fillStyle = pens.paper;
    c.fill();
    c.strokeStyle = pens.ink;
    c.lineWidth = 1.5;
    c.stroke();
    c.clip();
    c.translate(x, y);
    const thin = clamp(R / 110, 0.7, 1.35);
    this.#pictures[r.picture](pens, R, thin);
    c.restore();
  }
  #line(points: readonly (readonly [number, number])[], R: number, wide: number, alpha = 1): void {
    const c = this.#c;
    c.beginPath();
    for (const [i, [x, y]] of points.entries()) i ? c.lineTo(x * R, y * R) : c.moveTo(x * R, y * R);
    c.lineWidth = wide;
    c.globalAlpha = alpha;
    c.stroke();
  }
  #ball(x: number, y: number, r: number, fill: string, R: number, wide: number): void {
    const c = this.#c;
    c.beginPath();
    c.arc(x * R, y * R, r * R, 0, 7);
    c.globalAlpha = 1;
    c.fillStyle = fill;
    c.fill();
    c.lineWidth = wide;
    c.stroke();
  }
  /** Two things and the force on each, near and far by turns. */
  #pair(pens: RulePens, R: number, thin: number, away: boolean): void {
    const far = 0.52 + 0.3 * Math.sin(this.#sec * 0.8);
    const f = clamp(0.1 * left(far / 0.6, this.knobs.power), 0.015, 0.42);
    for (const side of [-1, 1]) {
      const [x, way] = [side * far * 0.62, away ? side : -side];
      const from = x + way * 0.1;
      const to = from + way * Math.min(f, away ? 0.9 : Math.max(0.02, far * 0.62 - 0.13));
      const head = Math.min(0.06, f * 0.6);
      this.#line(
        [
          [from, 0],
          [to, 0],
        ],
        R,
        2.4 * thin,
      );
      this.#line(
        [
          [to - way * head, -head * 0.7],
          [to, 0],
          [to - way * head, head * 0.7],
        ],
        R,
        2.4 * thin,
      );
      this.#ball(x, 0, 0.1, away ? pens.hi : pens.back, R, 1.5 * thin);
      if (away) {
        this.#line(
          [
            [x - 0.045, 0],
            [x + 0.045, 0],
          ],
          R,
          1.5 * thin,
        );
        this.#line(
          [
            [x, -0.045],
            [x, 0.045],
          ],
          R,
          1.5 * thin,
        );
      }
    }
  }
  readonly #pictures: Readonly<Record<Rule['picture'], (pens: RulePens, R: number, thin: number) => void>> = {
    waves: (pens, R, thin) => {
      const c = this.#c;
      for (let i = 0; i < 7; i++) {
        const r = ((i + ((this.#sec * 0.35) % 1)) / 7) * 1.05;
        c.beginPath();
        c.arc(0, 0, Math.max(0.001, r) * R, 0, 7);
        c.lineWidth = 2.6 * thin;
        c.globalAlpha = clamp(0.9 * left(Math.max(0.2, r) / 0.24, this.knobs.power), 0.02, 0.95);
        c.stroke();
      }
      this.#ball(0, 0, 0.07, pens.hi, R, 1.5 * thin);
    },
    push: (pens, R, thin) => this.#pair(pens, R, thin, true),
    pull: (pens, R, thin) => this.#pair(pens, R, thin, false),
    curve: (pens, R, thin) => {
      this.#line(
        [
          [-0.6, -0.62],
          [-0.6, 0.52],
          [0.72, 0.52],
        ],
        R,
        1.3 * thin,
      );
      const f = (r: number): number => left(r, this.knobs.power);
      const at = (r: number): [number, number] => [-0.6 + (r - 0.7) * 0.4, 0.52 - Math.min(1.1, f(r) * 0.55)];
      this.#line(
        Array.from({ length: 60 }, (_, i) => at(0.7 + (i / 59) * 3.2)),
        R,
        2.4 * thin,
      );
      const r = 2 + Math.sin(this.#sec * 0.6) * 1.1;
      this.#ball(...at(r), 0.055, pens.hi, R, 1.4 * thin);
    },
    threads: (pens, R, thin) => {
      const c = this.#c;
      const { charge } = this.knobs;
      const string = Array.from({ length: 41 }, (_, i) => stringAt(i / 40));
      this.#line(string, R, 2.6 * thin);
      for (const [x0, y0, x1, y1] of this.threads.lines) {
        this.#line(
          [
            [x0, y0],
            [x1, y1],
          ],
          R,
          1.2 * thin,
        );
        c.beginPath();
        c.arc(x1 * R, y1 * R, 0.022 * R * Math.sqrt(charge), 0, 7);
        c.fillStyle = pens.hi;
        c.globalAlpha = 1;
        c.fill();
        c.lineWidth = 0.8 * thin;
        c.stroke();
      }
      // the key hangs where the string ends
      const [x, y] = stringAt(1);
      this.#ball(x, y + 0.05, 0.05, pens.paper, R, 1.8 * thin);
      this.#line(
        [
          [x, y + 0.1],
          [x, y + 0.26],
          [x + 0.06, y + 0.26],
        ],
        R,
        2.2 * thin,
      );
      this.#line(
        [
          [x, y + 0.2],
          [x + 0.05, y + 0.2],
        ],
        R,
        2.2 * thin,
      );
    },
    orbit: (pens, R, thin) => {
      this.#line(this.orbit.trail, R, 1.1 * thin, 0.7);
      this.#ball(0, 0, 0.13, pens.back, R, 1.6 * thin);
      this.#ball(...this.orbit.at, 0.05, pens.hi, R, 1.4 * thin);
    },
    cloud: (pens, R, thin) => {
      const c = this.#c;
      const { pull } = this.knobs;
      c.fillStyle = pens.ink;
      for (const { way, far, age } of this.cloud.dots) {
        c.globalAlpha = 0.8 * clamp(age * 4, 0, 1) * clamp((9 - age) / 3, 0, 1);
        c.beginPath();
        c.arc((way[0] * far * R) / pull, (way[1] * far * R) / pull, 1.5 * thin, 0, 7);
        c.fill();
      }
      this.#ball(0, 0, 0.035, pens.hi, R, 1.2 * thin);
    },
    polygon: (pens, R, thin) => {
      const c = this.#c;
      const { sides } = this.knobs;
      const wide = 0.72;
      const shape = (r: number): [number, number][] =>
        Array.from({ length: sides + 1 }, (_, i) => {
          const a = ((2 * i + 1) * Math.PI) / sides + Math.PI / 2;
          return [r * Math.cos(a), r * Math.sin(a)];
        });
      this.#line(shape(wide / Math.cos(Math.PI / sides)), R, 1.5 * thin);
      this.#line(shape(wide), R, 1.5 * thin);
      c.beginPath();
      c.arc(0, 0, wide * R, 0, 7);
      c.globalAlpha = 1;
      c.strokeStyle = pens.hi;
      c.lineWidth = 3.4 * thin;
      c.stroke();
      c.strokeStyle = pens.ink;
      this.#line(
        [
          [-wide, 0],
          [wide, 0],
        ],
        R,
        1.1 * thin,
      );
    },
    light: (pens, R, thin) => {
      const c = this.#c;
      const from: [number, number] = [-0.8, 0.3];
      // the same rays go through all three sheets
      const sheet = (d: number): [number, number][] =>
        (
          [
            [0, -0.5],
            [0.16, -0.62],
            [0.16, 0.02],
            [0, 0.14],
          ] as const
        ).map(([x, y]) => [from[0] + d * (0.44 + x * 0.55), from[1] + d * (y * 0.72 + 0.04)]);
      for (const i of [0, 1, 2, 3]) this.#line([from, sheet(3.3)[i]!], R, 0.9 * thin, 0.5);
      for (const d of [3, 2, 1]) {
        const s = sheet(d);
        c.beginPath();
        for (const [i, [x, y]] of s.entries()) i ? c.lineTo(x * R, y * R) : c.moveTo(x * R, y * R);
        c.closePath();
        c.globalAlpha = 1;
        c.fillStyle = pens.paper;
        c.fill();
        c.globalAlpha = clamp(left(d, this.knobs.power), 0, 1);
        c.fillStyle = pens.hi;
        c.fill();
        c.globalAlpha = 1;
        c.lineWidth = 1.4 * thin;
        c.stroke();
        // as many squares as the area is times larger
        const mid = (a: number, b: number, u: number): [number, number] => [
          mix(s[a]![0], s[b]![0], u),
          mix(s[a]![1], s[b]![1], u),
        ];
        for (let i = 1; i < d; i++) {
          this.#line([mid(0, 1, i / d), mid(3, 2, i / d)], R, 0.8 * thin);
          this.#line([mid(0, 3, i / d), mid(1, 2, i / d)], R, 0.8 * thin);
        }
      }
      this.#ball(...from, 0.08, pens.hi, R, 1.5 * thin);
    },
  };
}
