import type { Ago } from '@hkp/engine';
import type { Piece } from '@hkp/solid';

/** What a solid thing is told when it is asked how it looks. */
export interface Seen {
  readonly ago: Ago;
  /** Seconds the reader has been watching. */
  readonly sec: number;
  /** Its height on the page in pixels. */
  readonly px: number;
  /** How much of it there is yet, from 0 to 1. */
  readonly presence: number;
  /** What a touch set going. `sway` swings about nothing and dies away, `since` is the seconds since the touch. */
  readonly sway: number;
  readonly since: number;
}

export interface Thing {
  readonly id: string;
  readonly name: string;
  readonly phase: 0 | 1 | 2 | 3;
  /** Powers of ten of metres. An idea has no size. */
  readonly scale: number | null;
  /** From 0 for matter to 1 for culture. */
  readonly complexity: number;
  readonly from: Ago;
  /** Years it took to come about. */
  readonly rise: number;
  readonly to?: Ago;
  /** What it came out of. */
  readonly out: readonly string[];
  /** How it bends the field. */
  readonly pull?: number;
  readonly turn?: number;
  /** Its height at rest and when it is what the reader follows, against the usual. */
  readonly rest?: number;
  readonly tall?: number;
  /** How far its picture is tipped towards the reader. */
  readonly tip?: number;
  /** What a touch does, in one plain sentence. */
  readonly touch: string;
  pieces(seen: Seen): readonly Piece[];
}

/** From 0 to 1 while a moment goes from `a` years ago to `b` years ago, by powers of ten. */
export const since = (ago: Ago, a: Ago, b: Ago): number => {
  const l = (x: number): number => Math.log(x + 1);
  const t = Math.max(0, Math.min(1, (l(a) - l(ago)) / (l(a) - l(b))));
  return t * t * (3 - 2 * t);
};
