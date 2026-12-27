/** A model as it came out of a file, before anything is done to it. */
export interface Model {
  readonly pieces: readonly Piece[];
  /** What was left out or guessed, in plain words, for whoever runs the tool. */
  readonly notes: readonly string[];
}

/** Corners, and the triangles between them. A model has one piece for each part that has a material of its own. */
export interface Piece {
  /** Three for each corner: where it stands in the whole model, in the axes and the unit of the file. */
  readonly at: Float64Array;
  /** Three for each triangle: the numbers of its corners, anticlockwise when seen from the front. */
  readonly faces: Uint32Array;
  /** Three for each corner. */
  readonly normal?: Float32Array;
  /** Two for each corner. 0, 0 is the top left of the picture. */
  readonly uv?: Float32Array;
  /** Four for each corner, from 0 to 1: red, green and blue in linear light, and how solid it is. */
  readonly colour?: Float32Array;
}

/** Linear light from a colour as it stands in a picture (sRGB), both from 0 to 1. */
export const toLight = (c: number): number => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** The other way round. */
export const fromLight = (l: number): number => (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055);

export const severalPictures = (count: number): string =>
  `Its parts wear ${count} different pictures, and are one mesh now. To use them, put them into one picture first.`;
