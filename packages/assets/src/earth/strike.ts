import {
  Cut,
  clamp,
  cross,
  ease,
  Fringe,
  Globe,
  hills,
  mix,
  mixInk,
  type Pen,
  Rings,
  Ruling,
  UNTURNED,
  unit,
  type Vec,
} from '@hkp/engine';
import { chalkAt, shadeAt } from '../_shared/light.ts';
import { chance } from './land.ts';

/** Where it strikes, as the eye has it: to the upper right, and towards the reader. */
export const AT: Vec = unit([0.52, 0.4, 0.755]);
/** Its radius: about the size of Mars, which is just over half as wide as the Earth. */
const SMALL = 0.245;
/** Where it is first seen, as a point in the distance. */
const AFAR = [0.62, 0.5] as const;
/** It has come this far when it touches, and this far when it has gone in. */
const TOUCH = 0.42;
const GONE = 0.66;

/** A ring about the place it strikes, so many radians from it, uneven by a share of that. */
function around(rings: Rings, middle: Vec, far: number, uneven: number, corners: number): Rings {
  const side = unit(cross([0, 1, 0], middle));
  const up = cross(middle, side);
  rings.clear();
  for (let i = 0; i < corners; i++) {
    const a = (i / corners) * 2 * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const reach = clamp(far * (1 + uneven * edge(c * 2.2 + 5, s * 2.2, far * 0.6)), 0.001, Math.PI - 0.001);
    const [p, q] = [Math.sin(reach), Math.cos(reach)];
    rings.push(
      middle[0] * q + (side[0] * c + up[0] * s) * p,
      middle[1] * q + (side[1] * c + up[1] * s) * p,
      middle[2] * q + (side[2] * c + up[2] * s) * p,
    );
  }
  rings.close();
  return rings;
}
const edge = hills(77);

/** What is told in directions of the eye is turned by nothing. */
const STILL = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);

/** The world that struck the young Earth, on its way in and as it goes in. */
export class Strike {
  readonly #globe = new Globe();
  readonly #cut = new Cut(this.#globe);
  readonly #ruling = new Ruling();
  readonly #fringe = new Fringe();
  readonly #rim = new Rings();
  readonly #melt = new Rings();
  readonly #splash = new Rings();

  /** How far the ground has melted from where it was struck, as an angle, once it has gone so far. */
  static melted(strike: number): number {
    return Math.PI * ease(strike, TOUCH, 0.9);
  }

  /** The part of the ground that has melted, for a cut of the Earth. */
  lay(cut: Cut, strike: number): Cut {
    cut.clear();
    const far = Strike.melted(strike);
    if (far <= 0.01) return cut;
    if (far > Math.PI - 0.15) return cut.fill();
    around(this.#melt, AT, far, 0.22, 96);
    if (this.#melt.sides[0] === -1) cut.fill();
    return cut.add(this.#melt, STILL);
  }

  /** The strokes that run ahead of the melt over the ground, and those that stand round the place itself. */
  drawSplash(pen: Pen, globe: Globe, strike: number): void {
    const far = Strike.melted(strike);
    const much = ease(strike, TOUCH, TOUCH + 0.06) * (1 - ease(strike, 0.74, 0.92));
    if (much <= 0 || far <= 0) return;
    const rings = around(this.#splash, AT, Math.min(far, 3), 0.22, 120);
    const pixel = 1 / (pen.px * globe.size);
    pen.fill(
      this.#fringe.trace(
        globe,
        rings,
        STILL,
        (corner) => much * (0.03 + 0.2 * chance(corner * 5 + 1) ** 3 + 0.05 * chance(corner)),
        Math.max(2.1 * pixel, 0.012),
      ),
      pen.inks.line.ochre,
    );
  }

  /** The body itself: what of it is not yet inside. `radius` is that of the Earth. */
  draw(pen: Pen, strike: number, radius: number): void {
    if (strike <= 0 || strike >= GONE) return;
    const globe = this.#globe;
    const near = clamp(strike / TOUCH) ** 1.7;
    const size = SMALL * near ** 0.8;
    if (size * pen.px < 0.4) return;
    // how far its middle is from the middle of the Earth
    const touching = radius + SMALL;
    const away = strike < TOUCH ? touching : mix(touching, radius - SMALL - 0.03, ease(strike, TOUCH, GONE));
    const x = mix(AFAR[0], away * AT[0], near);
    const y = mix(AFAR[1], away * AT[1], near);
    // where the two balls meet is a circle, and beyond it the smaller one is inside
    const meet = (away * away + radius * radius - SMALL * SMALL) / (2 * away);
    const open = clamp((meet - away) / SMALL, -1, 1);
    if (open >= 1) return;
    pen.at({ x, y: -y, size: 1 }, () => {
      globe.set(UNTURNED, 1, size);
      const cut = this.#cut.clear();
      const whole = open <= -0.999 || strike < TOUCH;
      if (whole) cut.fill();
      else {
        around(this.#rim, AT, Math.acos(open), 0, 72);
        if (this.#rim.sides[0] === -1) cut.fill();
        cut.add(this.#rim, STILL);
      }
      const { board, tone, paper } = pen.inks;
      pen.fill(cut.path, mixInk(paper, tone.matter, 0.8));
      const dark = board ? chalkAt : shadeAt;
      this.#ruling.draw(
        globe,
        {
          gap: mix(2.6, 4.6, clamp(pen.px / 900)) / pen.px,
          px: pen.px,
          tone: (a, b, c) => (whole || a * AT[0] + b * AT[1] + c * AT[2] > open ? dark(a, b, c) : 0),
        },
        (part) => pen.fill(part),
      );
      pen.ink(cut.path, { weight: 0.95 });
    });
  }
}
