import type { Volume } from '@hkp/contract';
import { compiled, type Making, type PartOnChip } from '../draw/part.ts';
import { gasOf } from '../draw/words.ts';

/** How many pixels go into one line of sight through gas, along a side. Gas is soft, and the strokes on it are not. */
export const SHARE = 4;
export const LIGHT: GPUTextureFormat = 'rgba16float';

/** Follows lines of sight through one volume. `finer` cuts them into shorter stretches, to see how right they are. */
export const volumeOnChip = async (
  { tray: { device, room, thing, solids }, form, own }: Making,
  part: Volume,
  finer = 1,
): Promise<PartOnChip> => {
  const module = await compiled(device, gasOf(form, part, SHARE));
  const pipe = await device.createRenderPipelineAsync({
    layout: device.createPipelineLayout({ bindGroupLayouts: [room, thing, own, solids] }),
    vertex: { module, entryPoint: 'whole' },
    fragment: {
      ...{ module, entryPoint: 'gas', constants: { STRETCHED: 1 / finer } },
      targets: [{ format: LIGHT }, { format: LIGHT }],
    },
  });
  return {
    ...{ bytes: 0, gas: true },
    draw: (pass, to) => {
      if (to !== 'gas') return;
      pass.setPipeline(pipe);
      pass.draw(3);
    },
  };
};
