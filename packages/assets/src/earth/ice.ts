import { Cut, clamp, ease, Fringe, type Globe, type Inks, mixInk, type Pen, Rings } from '@hkp/engine';
import type { Cap } from './caps.ts';
import { chance } from './land.ts';

/** Ice is bare paper. On the blackboard, where paper is dark, it is the side of the chalk. */
export const iceIn = (inks: Inks): string =>
  inks.board ? mixInk(inks.paper, inks.line.ink, 0.62) : inks.paper;

const fringe = new Fringe();

/**
 * The broken edge of ice: strokes of uneven length that point away from it. `apart` is how far one corner is from the next on the
 * page, in pixels. Where they are close together only some of them have a stroke, and more come out as the globe comes nearer.
 */
export function drawEdge(
  pen: Pen,
  globe: Globe,
  rings: Rings,
  apart: number,
  rows: Float64Array = globe.eye,
  mark: (corner: number) => number = (corner) => corner,
): void {
  const pixel = 1 / (pen.px * globe.size);
  const long = (3.2 + 2.6 * ease(pen.px, 200, 900)) * pixel;
  const share = apart / (3.1 + 0.9 * ease(pen.px, 300, 1200));
  pen.fill(
    fringe.trace(
      globe,
      rings,
      rows,
      (corner) => {
        const which = mark(corner);
        const there = clamp((share - chance(which * 7 + 3)) * 5);
        return there * long * (0.45 + 0.9 * chance(which * 3 + 1));
      },
      1.25 * pixel,
    ),
  );
}

/** The ice that lies over the sea and over the land around a pole. */
export class PolarIce {
  readonly #cuts: readonly [Cut, Cut];
  readonly #globe: Globe;

  constructor(globe: Globe) {
    this.#globe = globe;
    this.#cuts = [new Cut(globe), new Cut(globe)];
  }

  draw(pen: Pen, caps: readonly Cap[]): void {
    const colour = iceIn(pen.inks);
    caps.forEach((cap, i) => {
      if (cap.none) return;
      const around = Math.sin(Math.min(Math.PI / 2, (90 - cap.reach) * (Math.PI / 180)));
      drawEdge(pen, this.#globe, cap.rings, (around * 2 * Math.PI * this.#globe.size * pen.px) / 256);
      const cut = this.#cuts[i]!.clear();
      if (cap.most) cut.fill();
      cut.add(cap.rings);
    });
    caps.forEach((cap, i) => {
      if (!cap.none) pen.fill(this.#cuts[i]!.path, colour);
    });
  }
}

export const nothing = new Rings();
