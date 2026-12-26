import type { Placement } from '../space/placement.ts';
import type { Inks, Line, Tone } from './inks.ts';

/** What an outline is traced on. A canvas is one, and so is anything else with the same few moves. */
export interface Sheet {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  quadraticCurveTo(cx: number, cy: number, x: number, y: number): void;
  bezierCurveTo(ax: number, ay: number, bx: number, by: number, x: number, y: number): void;
  arc(x: number, y: number, radius: number, from: number, to: number, counterclockwise?: boolean): void;
  ellipse(
    x: number,
    y: number,
    rx: number,
    ry: number,
    turn: number,
    from: number,
    to: number,
    counterclockwise?: boolean,
  ): void;
  rect(x: number, y: number, width: number, height: number): void;
  closePath(): void;
}

/** An outline or a line, in the units of the asset: `(to) => to.arc(0, 0, 0.5, 0, TAU)`. */
export type Trace = (to: Sheet) => void;

export interface Stroke {
  /** 1 is the usual contour, 0.5 a fine line. The pen decides what that is on the screen, and it never goes grey. */
  readonly weight?: number;
  /** One of the inks of the surface, or a colour of its own. */
  readonly ink?: Line | (string & {});
  readonly strength?: number;
  /** Lengths of line and gap, in lines' widths. */
  readonly dash?: readonly number[];
  readonly dashFrom?: number;
  readonly ends?: 'round' | 'flat';
}

export interface Hatching {
  /** In radians. */
  readonly angle: number;
  /** From one line to the next, in the units of the asset. It is never so small that the lines run together. */
  readonly gap: number;
  readonly weight?: number;
  readonly ink?: Line | (string & {});
  readonly strength?: number;
}

export interface Lettering {
  /** The height of the type, in the units of the asset. */
  readonly size: number;
  readonly face?: 'display' | 'ui' | 'caps' | 'body' | 'italic';
  readonly ink?: Line | (string & {});
  readonly align?: 'left' | 'center' | 'right';
  readonly strength?: number;
}

/**
 * The hand of the site. A drawing says which marks it wants, in its own units, and the pen decides how they are made:
 * how heavy a line is at this size, how a wash is laid, what the ink is on this surface. So the look can change in
 * one place, and a faster pen can take over from this one without a drawing being touched.
 */
export interface Pen {
  readonly inks: Inks;
  /** How many pixels there are to a unit here. `1 / pen.px` is the width of a pixel. */
  readonly px: number;
  /** A line. */
  ink(trace: Trace, stroke?: Stroke): void;
  /**
   * A line that is heavier in some places than in others, as a graver cuts it. `points` is x, y, x, y… and `weight`
   * says how heavy it is at the i-th of them: 1 is the usual contour, and where it is 0 there is no line.
   */
  swell(points: ArrayLike<number>, weight: (i: number) => number, ink?: Line | (string & {})): void;
  /** A flat colour, laid a little out of register as on a hand-coloured plate. */
  wash(
    trace: Trace,
    tone: Tone | (string & {}),
    how?: { readonly shift?: number; readonly strength?: number },
  ): void;
  /** Solid ink. */
  fill(trace: Trace, ink?: Line | (string & {}), strength?: number): void;
  /** Bare paper, so that what is behind does not show. */
  clear(trace: Trace): void;
  /** Tone made of lines, kept inside an outline. */
  hatch(within: Trace, lines: Hatching): void;
  /** Tone made of dots. `points` is x, y, x, y… and `radius` is in units. */
  dots(points: ArrayLike<number>, radius: number, ink?: Line | (string & {}), strength?: number): void;
  letters(text: string, x: number, y: number, how: Lettering): void;
  /** Draw something that shows only inside an outline, or only outside it. */
  within(trace: Trace, draw: () => void, side?: 'inside' | 'outside'): void;
  /** Draw something in units of its own, placed within these. */
  at(place: Placement, draw: () => void): void;
  /** Stretch what is drawn, about 0, 0. For a thing seen from the side, or one that opens. */
  stretch(x: number, y: number, draw: () => void): void;
  /** Draw something with less ink. */
  faint(strength: number, draw: () => void): void;
}
