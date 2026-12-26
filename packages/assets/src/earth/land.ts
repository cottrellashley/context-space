import {
  type Ago,
  Cut,
  contour,
  ease,
  type Globe,
  mix,
  type Pen,
  partLog,
  type Rings,
  rowsAfter,
} from '@hkp/engine';
import type { Cap } from './caps.ts';
import { type Land, ridersOf, type Today } from './data.ts';

/** How long a piece of land takes to rise out of the sea, in years, and never more than this share of its life. */
const RISE = 3e7;
/** The coasts of today are drawn finely, and over these years they go over into those that the plates carry. */
export const FINE = [1.5e6, 4.5e6] as const;

/** A number from 0 to 1 that looks random, and is the same for the same piece every time. */
export const chance = (i: number): number => {
  const h = Math.imul(i + 1, 0x9e3779b1) >>> 0;
  return ((h ^ (h >>> 13)) % 1009) / 1009;
};

/** How far a piece of land has come up at a moment. The ages are rounded in the data, so pieces of one age are spread a little. */
function risen(from: Ago, i: number, ago: Ago): number {
  const begins = from * (1 - 0.03 * chance(i));
  const takes = Math.min(RISE + from * 0.02, from * 0.6);
  return ease(begins - ago, 0, takes);
}

/** Where a piece of land lies: under open sky, under the ice, or with the edge of the ice across it. */
export type Lie = 'bare' | 'iced' | 'half';

/** All the land there is at a moment, as it is seen, sorted by whether ice lies over it. */
export class Coasts {
  readonly globe: Globe;
  readonly bare: Cut;
  readonly iced: Cut;
  readonly half: Cut;
  readonly all: readonly Cut[];
  /** The same without what would hardly be seen, for the lines that follow the coast further out. */
  readonly plain: Cut;
  #eyes: Float64Array[] = [];
  #caps: readonly Cap[] = [];

  constructor(globe: Globe) {
    this.globe = globe;
    this.bare = new Cut(globe);
    this.iced = new Cut(globe);
    this.half = new Cut(globe);
    this.plain = new Cut(globe);
    this.all = [this.bare, this.iced, this.half];
  }

  /** Bring everything to a moment. `error` is how far a line may be off, as an angle, and `caps` is the ice that lies on the land. */
  lay(land: Land, today: Today | undefined, ago: Ago, error: number, caps: readonly Cap[]): this {
    this.#caps = caps.filter((cap) => !cap.none);
    for (const cut of this.all) cut.clear();
    this.#each(land, today, ago, error, (rings, i, rows, much, turn) =>
      this[this.#lie(rings, i, turn)].add(rings, rows, i, i + 1, much),
    );
    return this;
  }

  /** Bring only the plain lines to it. */
  layPlain(land: Land, today: Today | undefined, ago: Ago, error: number): Cut {
    const { plain } = this;
    plain.clear();
    this.#each(land, today, ago, error, (rings, i, rows, much) => plain.add(rings, rows, i, i + 1, much));
    return plain;
  }

  /** Turnings from where each plate is today to where the eye sees it. Good until the globe or the moment changes. */
  eyes(land: Land, ago: Ago): readonly Float64Array[] {
    const { motion } = land;
    motion.pose(ago);
    if (this.#eyes.length !== motion.count) this.#eyes = motion.rows.map(() => new Float64Array(9));
    for (let i = 0; i < motion.count; i++) rowsAfter(this.globe.eye, motion.rows[i]!, this.#eyes[i]!);
    return this.#eyes;
  }

  #each(
    land: Land,
    today: Today | undefined,
    ago: Ago,
    error: number,
    put: (rings: Rings, i: number, rows: Float64Array, much: number, turn: Float64Array | undefined) => void,
  ): void {
    const riders = ridersOf(today, land);
    if (riders && ago < FINE[1]) {
      const much = 1 - ease(ago, FINE[0], FINE[1]);
      const rings = riders.at(error, ago, much);
      const origin = today!.coast.originOf(today!.coast.at(error));
      // a small island that the plates do not have grows out of the sea while the coasts change over
      for (let i = 0; i < rings.count; i++) {
        put(rings, i, this.globe.eye, riders.fresh[origin[i]!] ? much : 1, undefined);
      }
      return;
    }
    const { detail, shapes, motion } = land;
    const eyes = this.eyes(land, ago);
    const level = detail.at(error);
    const origin = detail.originOf(level);
    for (let i = 0; i < level.count; i++) {
      const which = origin[i]!;
      const shape = shapes[which]!;
      if (shape.kind !== 'coast' || shape.from < ago) continue;
      const much = risen(shape.from, which, ago);
      if (much > 0.01) put(level, i, eyes[shape.plate]!, much, motion.rows[shape.plate]!);
    }
  }

  /** `turn` carries a piece from where it is today to where it was. */
  #lie(rings: Rings, i: number, turn: Float64Array | undefined): Lie {
    if (this.#caps.length === 0) return 'bare';
    const x = rings.caps[i * 4]!;
    const y = rings.caps[i * 4 + 1]!;
    const z = rings.caps[i * 4 + 2]!;
    const reach = rings.caps[i * 4 + 3]!;
    const lat = Math.asin(Math.max(-1, Math.min(1, turn ? turn[6]! * x + turn[7]! * y + turn[8]! * z : z)));
    let lie: Lie = 'bare';
    for (const cap of this.#caps) {
      if (lat * cap.pole - reach > cap.inner) return 'iced';
      if (lat * cap.pole + reach > cap.outer) lie = 'half';
    }
    return lie;
  }
}

/** What the pieces of land are widened by, so that no crack is left between two that lie against each other. In units. */
export const closing = (globe: Globe, px: number, ago: Ago): number =>
  Math.max(0.4 / px, globe.size * (0.0016 * ease(ago, FINE[0], FINE[1]) + 0.0074 * ease(ago, 4e7, 2.5e8)));

/** How much of a coast is left open, to say that nobody can know where it was. Up to a billion years ago there is a good guess. */
export const unsure = (ago: Ago): number => 0.46 * ease(ago, 9.5e8, 1.6e9);

/** How wide the line of a coast is, in units. */
export const coastline = (px: number): number => mix(0.55, 1, partLog(px, 60, 900)) / px;

/**
 * Coasts in ink. The land is in pieces that lie against each other, so all the edges are drawn first, and what is laid over them
 * leaves only the half that faces the sea.
 */
export function drawCoasts(pen: Pen, coasts: Coasts, close: number, line: number): void {
  for (const cut of coasts.all) cut.each((part) => pen.fill(part), close + line, 0.7 * line);
}

/** From one gap in a broken coast to the next, in pixels, and up to twice as many. */
const APART = 11;

/**
 * Break the coasts, by laying the colour of the sea over them here and there. The gaps stay as wide as they are on the page while
 * the globe grows, and where there comes to be room between two of them another one opens.
 */
export function breakCoasts(pen: Pen, coasts: Coasts, open: number, wide: number, sea: string): void {
  if (open <= 0) return;
  const radius = pen.px * coasts.globe.size;
  // so far apart on the globe that it looks well at one height, and then half that at twice the height
  const finest = Math.log2(radius / 64);
  const step = Math.floor(finest);
  const apart = APART / 64 / 2 ** step;
  const share = open / 2 ** (finest - step);
  const next = ease(finest - step, 0.25, 1);
  const stroke = { ink: sea, weight: (2.4 * wide * pen.px + 1) / contour(pen.px), ends: 'flat' } as const;
  for (const cut of coasts.all) {
    if (cut.empty) continue;
    pen.ink(cut.dashes(apart, 1 - share), stroke);
    if (next > 0) pen.ink(cut.dashes(apart, 1 - share * next, apart / 2), stroke);
  }
}
