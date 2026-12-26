import { ease, mix, mixInk, type Pen, type Sheet, seeded, TAU } from '@hkp/engine';

/** How a swarm is being drawn: how much there is of one of its pieces, and where it has got to. */
export interface Going {
  readonly seconds: number;
  /** From 0 to 1 for the piece whose turn it is: 0 for the first to come or go, 1 for the last. */
  much(turn: number): number;
  /** How far from the middle a piece is that goes round at `far`. */
  far(far: number, turn: number): number;
  /** Where in its round a piece is that goes round at `angle`, for a swarm that has not spread out yet. */
  angle?(angle: number, turn: number): number;
}

interface Piece {
  readonly far: number;
  readonly from: number;
  /** When its turn comes, from 0 to 1. */
  readonly turn: number;
  /** For dust how large it is in pixels, for a trail how long it is, for a stone its radius. */
  readonly size: number;
  /** For a stone: how far each of its corners is from its middle, and how it lies. */
  readonly corners: readonly number[];
  readonly lie: number;
}

export interface SwarmPlan {
  readonly seed: number;
  /** How many there are of each kind. */
  readonly dust: number;
  readonly trails: number;
  readonly stones: number;
  /** How far from the middle the nearest and the furthest go round. */
  readonly between: readonly [near: number, far: number];
  /** 0 fills the disc evenly, and more than that brings the pieces in towards the middle. */
  readonly inward: number;
  /** How far the disc is tipped towards the reader, and how far it leans on the page. */
  readonly open: number;
  readonly lean: number;
  /** The radius of the largest stone. Left out, it is that of a stone in the disc that the Earth was made of. */
  readonly largest?: number;
  /** The stones are molten, and round. */
  readonly drops?: boolean;
}

/** Radians a second for something that goes round at a distance of one. What is nearer goes round faster, as Kepler found. */
const PACE = 0.05;
const SIZES = [0.42, 0.62, 0.95] as const;

type Side = 'behind' | 'before';

/**
 * Dust and stones that go round in a flat disc, seen from a little above it. The half that is behind is drawn before what is in the
 * middle, and the half that is in front after it.
 */
export class Swarm {
  readonly #plan: SwarmPlan;
  readonly #dust: readonly Piece[];
  readonly #trails: readonly Piece[];
  readonly #stones: readonly Piece[];
  readonly #dots: number[] = [];

  constructor(plan: SwarmPlan) {
    this.#plan = plan;
    const chance = seeded(plan.seed);
    const [near, far] = plan.between;
    const piece = (size: number, corners = 0): Piece => ({
      // as many further out as further in, so that the disc is evenly filled
      far: Math.sqrt(near ** 2 + (far ** 2 - near ** 2) * chance() ** (1 + plan.inward)),
      from: chance() * TAU,
      turn: chance(),
      size,
      corners: Array.from({ length: corners }, () => 0.74 + 0.36 * chance()),
      lie: chance() * TAU,
    });
    this.#dust = Array.from({ length: plan.dust }, (_, i) => piece(i % 9 === 0 ? 2 : i % 3 === 0 ? 1 : 0));
    this.#trails = Array.from({ length: plan.trails }, () => piece(0.08 + 0.75 * chance() ** 2));
    this.#stones = Array.from({ length: plan.stones }, (_, i) =>
      piece(((plan.largest ?? 0.028) / 14) * (3 + 11 * chance() ** 2.4), 6 + (i % 5)),
    );
  }

  /** The stones are the colour of rock, unless they are given another. */
  draw(pen: Pen, side: Side, going: Going, colour?: string): void {
    const { board, tone, line } = pen.inks;
    const rock = colour ?? (board ? mixInk(tone.matter, line.ink, 0.25) : tone.matter);
    pen.at({ x: 0, y: 0, size: 1, turn: this.#plan.lean }, () => {
      this.#drawTrails(pen, side, going);
      this.#drawDust(pen, side, going);
      this.#drawStones(pen, side, going, rock);
    });
  }

  /** Where in its round a piece is. The half of the round that is behind runs from π to 2π. */
  #angle(piece: Piece, far: number, going: Going): number {
    const along = piece.from - (going.seconds * PACE) / Math.max(0.12, far) ** 1.5;
    const angle = going.angle ? going.angle(piece.from, piece.turn) + along - piece.from : along;
    return angle - Math.floor(angle / TAU) * TAU;
  }

  #drawTrails(pen: Pen, side: Side, going: Going): void {
    const { open } = this.#plan;
    pen.ink(
      (to) => {
        for (const piece of this.#trails) {
          const much = going.much(piece.turn);
          if (much <= 0) continue;
          const far = going.far(piece.far, piece.turn);
          const end = this.#angle(piece, far, going);
          if (end > Math.PI !== (side === 'behind')) continue;
          const start = Math.max(side === 'behind' ? Math.PI : 0, end - much * piece.size);
          to.moveTo(far * Math.cos(start), far * open * Math.sin(start));
          to.ellipse(0, 0, far, far * open, 0, start, end);
        }
      },
      { weight: 0.34 },
    );
  }

  #drawDust(pen: Pen, side: Side, going: Going): void {
    const { open } = this.#plan;
    const dots = this.#dots;
    const large = Math.max(0.85, Math.min(1.9, pen.px / 460));
    for (const [kind, size] of SIZES.entries()) {
      dots.length = 0;
      for (const piece of this.#dust) {
        if (piece.size !== kind || going.much(piece.turn) <= 0.5) continue;
        const far = going.far(piece.far, piece.turn);
        const angle = this.#angle(piece, far, going);
        if (angle > Math.PI !== (side === 'behind')) continue;
        dots.push(far * Math.cos(angle), far * open * Math.sin(angle));
      }
      pen.dots(dots, (size * large) / pen.px);
    }
  }

  #drawStones(pen: Pen, side: Side, going: Going, colour: string): void {
    const { open, lean, drops = false } = this.#plan;
    for (const stone of this.#stones) {
      const much = going.much(stone.turn);
      if (much <= 0) continue;
      const far = going.far(stone.far, stone.turn);
      const angle = this.#angle(stone, far, going);
      if (angle > Math.PI !== (side === 'behind')) continue;
      const size = stone.size * much;
      const height = size * pen.px;
      if (height < 0.5) continue;
      const turn = stone.lie + going.seconds * 0.3 * (stone.turn - 0.5);
      const shape = (to: Sheet): void => {
        if (drops) {
          to.arc(0, 0, 1, 0, TAU);
          return;
        }
        const n = stone.corners.length;
        for (let k = 0; k < n; k++) {
          const a = turn + (k / n) * TAU;
          const r = stone.corners[k]!;
          if (k === 0) to.moveTo(r * Math.cos(a), r * Math.sin(a));
          else to.lineTo(r * Math.cos(a), r * Math.sin(a));
        }
        to.closePath();
      };
      const x = far * Math.cos(angle);
      const y = far * open * Math.sin(angle);
      pen.at({ x, y, size, turn: -lean }, () => {
        // the stone in ink, and over it the side that is lit, a little smaller and nearer to the light
        pen.fill(shape);
        // A small one is mostly ink, and a large one has a line round it.
        const large = ease(height, 4, 14);
        const inner = mix(0.84 - 0.8 / Math.max(3, height), 1 - 2.1 / Math.max(3, height), large);
        const off = mix(0.13, 1 / Math.max(3, height), large);
        if (inner > 0.1) pen.at({ x: -off, y: -off * 0.92, size: inner }, () => pen.fill(shape, colour));
      });
    }
  }
}
