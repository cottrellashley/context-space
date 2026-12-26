import type { Inks } from '../draw/inks.ts';
import type { Camera } from '../space/camera.ts';
import type { Body, Extent, Now } from '../world/world.ts';

/** All there is to know about one picture. Every layer is given the same one, so they cannot disagree. */
export interface Picture {
  /** Everything on the screen, from the back to the front. */
  readonly bodies: readonly Body[];
  readonly screen: Extent;
  /** Pixels of the canvas to a CSS pixel. */
  readonly dpr: number;
  readonly now: Now;
  readonly camera: Camera;
  readonly inks: Inks;
  /** The path of the thing the reader has chosen, and of the one under the pointer. */
  readonly chosen: string | undefined;
  readonly pointed: string | undefined;
  /** Seconds since the last picture. */
  readonly dt: number;
  /** The reader has asked for less motion. Nothing should move by itself. */
  readonly still: boolean;
  /** The picture is moving under the reader's hand, and quickness matters more than the last bit of sharpness. */
  readonly hurried: boolean;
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
  /** Says true to be asked again for the next picture, whatever else is or is not moving. */
  draw(context: Contexts[K], picture: Picture): boolean;
  /** It is taken off the stage, or its context is lost. */
  stop?(): void;
}

export type AnyLayer = Layer<'2d'> | Layer<'webgl2'> | Layer<'none'>;
