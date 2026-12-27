import type { Solid } from '@hkp/contract';
import { compiled, DEPTH, type For, LAYERS, type Making, type PartOnChip, RAW, SHADES } from './part.ts';
import { type ShapeOnChip, shapeOnChip } from './shape.ts';
import { solidOf } from './words.ts';

/** Zeros, for the numbers that a shape does not bring. */
const none = new WeakMap<GPUDevice, GPUBuffer>();
const noneOf = (device: GPUDevice): GPUBuffer => {
  let b = none.get(device);
  if (!b) {
    b = device.createBuffer({ size: 16, usage: GPUBufferUsage.VERTEX });
    none.set(device, b);
  }
  return b;
};

/** A solid shape, with a pipeline for each kind of picture that it is laid down for. */
export const solidOnChip = async (
  { tray: { device, finest }, form, layout, files }: Making,
  part: Solid,
): Promise<PartOnChip> => {
  const [shape, other] = await Promise.all([
    shapeOnChip(device, part.shape, finest, files),
    typeof part.shadow === 'object' ? shapeOnChip(device, part.shadow, finest, files) : undefined,
  ]);
  // what throws its shadow may be a simpler shape
  const casts = other ?? shape;
  const primitive: GPUPrimitiveState = { topology: 'triangle-list', cullMode: part.cut ? 'none' : 'back' };
  const depthStencil: GPUDepthStencilState = {
    ...{ format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater' },
  };
  const shaded: GPUDepthStencilState = { ...depthStencil, format: SHADES };
  const cut = part.cut ?? false;
  const module = await compiled(device, solidOf(form, part.shader, { cut, shade: 0 }));
  const to = (entryPoint: string, formats: readonly GPUTextureFormat[]) =>
    device.createRenderPipelineAsync({
      ...{ layout, primitive, depthStencil },
      vertex: { module, entryPoint: 'solid_corner', buffers: shape.layout },
      fragment: { module, entryPoint, targets: formats.map((format) => ({ format })) },
    });
  const shade = async (which: number): Promise<GPURenderPipeline | undefined> => {
    if (part.shadow === false) return undefined;
    const by = await compiled(device, solidOf(form, part.shader, { cut, shade: which }));
    return device.createRenderPipelineAsync({
      ...{ layout, depthStencil: shaded },
      vertex: { module: by, entryPoint: 'solid_shade', buffers: casts.layout },
      primitive: { topology: 'triangle-list', cullMode: 'none' },
    });
  };
  const [screen, plate, lamp, above] = await Promise.all([
    ...[to('solid_seen', LAYERS), to('solid_kept', RAW)],
    ...[shade(0), shade(1)],
  ]);
  const pipes: Partial<Record<For, GPURenderPipeline | undefined>> = { screen, plate, lamp, above };
  return {
    bytes: shape.bytes + (casts === shape ? 0 : casts.bytes),
    draw(pass, kind) {
      const pipe = pipes[kind];
      if (!pipe) return;
      pass.setPipeline(pipe);
      const seen: ShapeOnChip = kind === 'screen' || kind === 'plate' ? shape : casts;
      const zeros = noneOf(device);
      const { at = zeros, normal = zeros, uv = zeros, colour = zeros } = seen;
      for (const [i, b] of [at, normal, uv, colour].entries()) pass.setVertexBuffer(i, b);
      if (seen.index) {
        pass.setIndexBuffer(seen.index, seen.wide ? 'uint32' : 'uint16');
        pass.drawIndexed(seen.count);
      } else pass.draw(seen.count);
    },
  };
};
