/** What every kind of part shares: what it is drawn into, and what it is made with. */
import type { Form, Now, State } from '@hkp/contract';
import type { Atlas } from '../globe/atlas.ts';
import type { Sight } from '../globe/seen.ts';
import type { Pose } from '../maths.ts';
import type { Room } from '../where/room.ts';
import type { Drawn } from './drawn.ts';
import type { Files } from './shape.ts';
import type { Timer } from './timer.ts';
import { faultsOf, type Shader } from './words.ts';

/** The pictures that a solid is laid down in. See `layers.wgsl`. */
export const LAYERS: readonly GPUTextureFormat[] = ['rgba8unorm-srgb', 'rg16float', 'rgba8unorm', 'r32uint'];
export const DEPTH: GPUTextureFormat = 'depth32float';
/** What is laid down for a plate, before its outlines are found. See `Raw` in the same file. */
export const RAW: readonly GPUTextureFormat[] = [
  ...(['rgba8unorm-srgb', 'rg16float', 'r32uint', 'r32float', 'rg8unorm', 'rgba16uint'] as const),
];
/** What the lamp sees, and what is seen from straight above. */
export const SHADES: GPUTextureFormat = 'depth16unorm';

/**
 * What something is laid down for: the screen, a plate, what the lamp sees, what is seen from straight above, the light
 * of gas, or the finished page that strokes and points of light are laid over.
 */
export type For = 'screen' | 'plate' | 'lamp' | 'above' | 'gas' | 'over';

/** What all brushes of a painter share. */
export interface Tray {
  readonly device: GPUDevice;
  /** How many metres the finest dot is wide. */
  readonly finest: number;
  /** For the picture as a whole. */
  readonly room: GPUBindGroupLayout;
  /** For one thing in it. */
  readonly thing: GPUBindGroupLayout;
  /** The measured maps of all globes. */
  readonly atlas: Atlas;
  /** The gas in the picture, for what is drawn over the page. */
  readonly seen: GPUBindGroupLayout;
  /** How far away everything solid is, for the gas. */
  readonly solids: GPUBindGroupLayout;
}

/** What a part is made with. */
export interface Making {
  readonly tray: Tray;
  readonly form: Form;
  /** What its pipelines are given: the room, the thing, and the lists and pictures of the form. */
  readonly layout: GPUPipelineLayout;
  /** The last of these three by itself. */
  readonly own: GPUBindGroupLayout;
  /** The lists of the form, for a part that needs them beside something else. */
  readonly lists: readonly GPUBuffer[];
  readonly files: Files;
  /** Into how many times shorter stretches lines of sight through gas are cut. */
  readonly finer: number;
}

/** Who looks at a thing: for a picture, for a plate, or for its shade. */
export interface Looked {
  readonly thing: Drawn;
  readonly room: Room;
  /** How the thing lies in the room. */
  readonly pose: Pose;
  readonly sight: Sight;
  /** How wide a pixel is at the middle of the room. */
  readonly pixel: number;
}
/** What of a part is seen. Only the part itself knows what it means. */
export interface InView {
  readonly first: number;
  readonly count: number;
  readonly net: number;
}

/** One part of a form, ready to draw. */
export interface PartOnChip {
  readonly bytes: number;
  /** Whether it is drawn over the finished page, and not laid down with everything else. */
  readonly over?: boolean;
  /** Whether it is gas. */
  readonly gas?: boolean;
  /** Works out what it needs before it is drawn over the page. */
  ready?(making: Ready): void;
  /**
   * For a part that is too large to be drawn whole, such as the ground of a globe. `see` works out what of it is seen. It is
   * asked once for each room that the part is drawn in, and `send` hands all of that to the chip before anything is drawn.
   * `begin` comes first, once for each picture.
   */
  readonly begin?: () => void;
  readonly see?: (look: Looked) => InView | undefined;
  readonly send?: () => void;
  /**
   * Draws it, if it is seen in a picture of this kind. The room, the thing and the lists of the form are bound already.
   * `seen` is what `see` has said.
   */
  draw(pass: GPURenderPassEncoder, to: For, seen?: InView): void;
}

/** The gas in a picture, told for each spot of the screen. See `sight.wgsl`. */
export interface GasSeen {
  readonly light: GPUTextureView;
  readonly marks: GPUTextureView;
  readonly set: GPUBindGroup;
}

/** What there is when something is worked out on the chip for a picture. */
export interface Ready {
  readonly encoder: GPUCommandEncoder;
  readonly now: Now;
  readonly state: State;
  readonly timer: Timer;
  /** Binds the room, the thing, and the lists and pictures of the form. */
  bind(pass: GPUComputePassEncoder): void;
  /** Left out before the gas has been drawn. */
  readonly seen?: GasSeen;
}

/** Compiles a shader, and says what is wrong in the lines of the file that it is in. */
export const compiled = async (device: GPUDevice, shader: Shader): Promise<GPUShaderModule> => {
  const module = device.createShaderModule({ code: shader.code });
  const faults = faultsOf(shader, await module.getCompilationInfo());
  if (faults.length) throw new Error(faults.join('\n'));
  return module;
};
