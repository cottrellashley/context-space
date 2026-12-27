/** What is drawn over the page with a pen: the ways that bits take, fine lines, and points of light. */
import { compiled, DEPTH, type Making, type PartOnChip } from './part.ts';
import { type Over, overOf } from './words.ts';

/**
 * The page while something is drawn over it. The chip draws strokes in any order. With 8 bits for a colour, that order would
 * show as a shimmer.
 */
export const PAGE: GPUTextureFormat = 'rgb10a2unorm';

export const penOnChip = async (
  { tray: { device, room, thing, seen }, form, own }: Making,
  part: Over,
): Promise<PartOnChip> => {
  const kept = part.draw === 'strokes' && 'kept' in part.on ? part.on : undefined;
  const pieces = part.draw === 'lines' ? part.pieces : (kept?.pieces ?? 16);
  const dots = part.draw === 'sparks';
  const module = await compiled(device, overOf(form, part, pieces));
  const pipe = await device.createRenderPipelineAsync({
    layout: device.createPipelineLayout({ bindGroupLayouts: [room, thing, own, seen] }),
    vertex: { module, entryPoint: 'vs' },
    fragment: {
      ...{ module, entryPoint: 'fs' },
      targets: [
        {
          format: PAGE,
          blend: {
            // light on light, so that the order does not matter. Only a point of light keeps what is behind it away
            color: { srcFactor: 'one', dstFactor: dots ? 'one-minus-src-alpha' : 'one-minus-src' },
            // the page keeps in mind where a point of light is, because that shines on what is round it
            alpha: { srcFactor: dots ? 'one' : 'zero', dstFactor: 'one' },
          },
        },
      ],
    },
    primitive: { topology: 'triangle-strip' },
    depthStencil: { format: DEPTH, depthWriteEnabled: false, depthCompare: 'greater' },
  });
  const count = kept ? kept.kept : (part as { readonly count: number }).count;
  return {
    ...{ bytes: 0, over: true },
    draw: (pass, to) => {
      if (to !== 'over') return;
      pass.setPipeline(pipe);
      pass.draw(dots ? 4 : 2 * pieces + 2, count);
    },
  };
};
