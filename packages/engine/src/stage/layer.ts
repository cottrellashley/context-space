import type { Inks } from '../draw/inks.ts';
import type { Camera, Moved } from '../space/camera.ts';
import type { Body, Extent, Now } from '../world/world.ts';

/** A point of the screen, in CSS pixels from its top left corner. */
export interface Point {
  readonly x: number;
  readonly y: number;
}

/** A part of the screen that has words or controls on it. What lies behind keeps clear of it. */
export interface Box extends Point {
  readonly width: number;
  readonly height: number;
}

/** What one thing on the screen has to do with another. */
export interface Tie {
  readonly from: Body;
  readonly to: Body;
  /** How much, as a whole number: so many lines are drawn between them. */
  readonly lines: number;
}

/** How far the reader has come since the last picture. */
export interface Travel extends Moved {
  /** Steps of time, more than nothing when they went back. Divide by `dt` for how fast time is passing. */
  readonly steps: number;
}

/** All there is to know about what is on the screen. */
export interface Scene {
  /** Everything on the screen, from the back to the front. */
  readonly bodies: readonly Body[];
  readonly screen: Extent;
  /** Pixels of the canvas to a CSS pixel. */
  readonly dpr: number;
  readonly now: Now;
  readonly camera: Camera;
  readonly travel: Travel;
  readonly inks: Inks;
  /** The path of the thing the reader has chosen, and of the one under the pointer. */
  readonly chosen: string | undefined;
  readonly pointed: string | undefined;
  /** Where the pointer is, or the finger, if there is one. */
  readonly pointer: Point | undefined;
  /** What the chosen thing has to do with others that are on the screen. */
  readonly ties: readonly Tie[];
  /** Seconds since the last picture. 0 for one that was asked for by itself. */
  readonly dt: number;
  /** The reader has asked for less motion. Nothing should move by itself. */
  readonly still: boolean;
  /** The picture is moving under the reader's hand, and quickness matters more than the last bit of sharpness. */
  readonly hurried: boolean;
}

/** One picture. Every layer is given the same one, so they cannot disagree. */
export interface Picture extends Scene {
  /** Where there are words. Every layer has said so before any of them is drawn. */
  readonly boxes: readonly Box[];
}

interface Contexts {
  '2d': CanvasRenderingContext2D;
  webgl2: WebGL2RenderingContext;
  /** No canvas: for a layer made of page elements, such as names a screen reader can find. */
  none: undefined;
}

/**
 * One sheet of the picture. The stage lays them over each other in the order they are given: the field at the back,
 * the drawings on it, names over both.
 */
export interface Layer<K extends keyof Contexts = keyof Contexts> {
  readonly name: string;
  readonly kind: K;
  /** How many pictures a second its own movement needs when nothing else moves. 0 or left out if it has none. */
  readonly rate?: number;
  /** Once, when it is put on the stage. A WebGL layer is given a new context here if the old one is lost. */
  start?(context: Contexts[K], host: HTMLElement): void;
  /** Say where its words will be. It is asked before anything is drawn, so that what lies behind can make room. */
  place?(scene: Scene): readonly Box[];
  /** Says true to be asked again for the next picture, whatever else is or is not moving. */
  draw(context: Contexts[K], picture: Picture): boolean;
  /** It is taken off the stage, or its context is lost. */
  stop?(): void;
}

export type AnyLayer = Layer<'2d'> | Layer<'webgl2'> | Layer<'none'>;
