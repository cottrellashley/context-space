import type { Shape } from './shapes.ts';
import type { Mat, Vec } from './space.ts';

/** A colour by what it is for. Each has its own value on paper and on the blackboard. */
export type Wash =
  'paper' | 'matter' | 'sea' | 'warm' | 'life' | 'mind' | 'maths' | 'ochre' | 'hot' | 'ice' | 'ink';
export type Line = 'ink' | 'mind' | 'maths' | 'ochre';
/** The colour that a thing has by daylight, such as `#cdb78e` for sand. On the blackboard it is drawn as dark as the rest. */
export type Real = `#${string}`;
/** One colour, or some way from one to another: 0 is all of the first. */
export type Tint = Wash | Real | readonly [from: Wash | Real, to: Wash | Real, share: number];

/**
 * What is on the surface of a thing. `how` is four numbers whose sense depends on the skin.
 *
 * - `plain`: nothing.
 * - `earth`: how molten, how much crust, how full the sea, how far the ice has come, each from 0 to 1.
 * - `star`: it gives light and takes none. How much paler what wells up in it is than the rest, for a red one.
 * - `moon`: how molten, how cratered, how much dark plain.
 * - `bands`: how strong.
 * - `folds`: how deep, and how far a wave of thought has gone over it.
 * - `void`: no light comes from it at all, on paper and on the blackboard alike.
 * - `glass`: how far it is open at the front, so that what is inside is seen, from 0 to 2. If the second is 1, the opening
 *   always faces the reader, however the thing is turned, and if it is 2 it is on the side of its own z. The third is how thick its wall is where it is cut, against its size.
 *   Without that the edge is a line.
 * - `field`: a sheet of empty space, whose x and y are counted in page heights and whose z is up. Its fine lines flow apart as
 *   the reader comes closer, and there is a ring round the middle at every power of ten. The first number is how tall the
 *   page is, as a power of ten of metres. The next two are how far it is drawn along x and along y. The last is how tall the
 *   page is in the length by which the field trembles, or 0 if it lies still.
 */
export type Skin = 'plain' | 'earth' | 'star' | 'moon' | 'bands' | 'folds' | 'glass' | 'void' | 'field';

/** Something that passes through a field as a wave. */
export interface Wave {
  /** From one crest to the next, in page heights. */
  readonly long: number;
  /** Which way it goes, as an angle from x. */
  readonly way: number;
  /** How high its crests are, against its length. */
  readonly high: number;
  readonly wash: Tint;
  /** How much of it there is, from 0 to 1. */
  readonly much: number;
}

/** A surface somewhere in the thing it belongs to. */
export interface Solid {
  readonly shape: Shape;
  readonly at?: Vec;
  readonly size?: number | Vec;
  readonly turn?: Mat;
  readonly wash: Tint;
  readonly line?: Line;
  readonly skin?: Skin;
  readonly how?: readonly [number, number, number, number];
  /** What passes through it, for a field. */
  readonly waves?: readonly Wave[];
  /** The light comes from here and not from the upper left. */
  readonly lamp?: Vec;
  /** How heavy its outline is. 1 is the usual. */
  readonly outline?: number;
  /** The size of one of its pieces against the whole, when it is made of many. */
  readonly fine?: number;
  /** The same surface at many places at once, such as every blade of a meadow. */
  readonly many?: Many;
  /** A map of the whole surface, from pole to pole. */
  readonly map?: { readonly key: string; readonly version: number; readonly image: TexImageSource };
}

/** Eight numbers for each copy: its place, its size, and its turning as x, y, z, w. */
export interface Many {
  readonly key: string;
  /** Copies that have moved say so with another number. */
  readonly version: number;
  readonly data: Float32Array;
  readonly count: number;
}
export const COPY = 8;

/** Many small strokes. Eight numbers for each: its place, which way it goes, how long it is, how dark. */
export interface Grains {
  readonly grains: Float32Array;
  readonly count: number;
  readonly wash: Tint;
  /** Its width in pixels when the thing is large. */
  readonly width?: number;
}

export type Piece = Solid | Grains;
export const GRAIN = 8;
