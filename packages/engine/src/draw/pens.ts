/** What is drawn over the page with a pen: the ways that bits take, fine lines, and points of light. */
import type { Form } from '@hkp/contract';
import { compiled, DEPTH } from './brush.ts';
import { type Over, overOf } from './words.ts';

/**
 * The page while something is drawn over it. The chip draws strokes in any order. With 8 bits for a colour, that order would
 * show as a shimmer.
 */
export const PAGE: GPUTextureFormat = 'rgb10a2unorm';

/** A part that is ready to draw. */
export interface Pen {
  readonly pipe: GPURenderPipeline;
  /** How many there are, and how many corners each has. */
  readonly count: number;
  readonly corners: number;
}

export const penOnChip = async (
  device: GPUDevice,
  form: Form,
  part: Over,
  layout: GPUPipelineLayout,
): Promise<Pen> => {
  const kept = part.draw === 'strokes' && 'kept' in part.on ? part.on : undefined;
  const pieces = part.draw === 'lines' ? part.pieces : (kept?.pieces ?? 16);
  const module = await compiled(device, overOf(form, part, pieces));
  const dots = part.draw === 'sparks';
  const pipe = await device.createRenderPipelineAsync({
    layout,
    vertex: { module, entryPoint: 'vs' },
    fragment: {
      ...{ module, entryPoint: 'fs' },
      targets: [
        {
          format: PAGE,
          // light on light, so that the order does not matter. Only a point of light keeps what is behind it away
          blend: {
            color: { srcFactor: 'one', dstFactor: dots ? 'one-minus-src-alpha' : 'one-minus-src' },
            alpha: { srcFactor: 'zero', dstFactor: 'one' },
          },
        },
      ],
    },
    primitive: { topology: 'triangle-strip' },
    depthStencil: { format: DEPTH, depthWriteEnabled: false, depthCompare: 'greater' },
  });
  const count = kept ? kept.kept : (part as { readonly count: number }).count;
  return { pipe, count, corners: dots ? 4 : 2 * pieces + 2 };
};
