import { PATCHES, SIDE, waves } from '../../../content/forms/sea/spectrum.ts';
import wavesCode from '../../../content/forms/sea/waves.wgsl?raw';
import { buffer, filled, type Sheet, shader, sheet } from './gpu.ts';

export interface Sea {
  waves: Sheet;
  steep: number[];
  high: number;
  /** Work out the sea for a moment. */
  stir(encoder: GPUCommandEncoder, beat: number): void;
}

export async function sea(
  device: GPUDevice,
  wind: number,
  towards: number,
  shrink: (t: GPUTexture, e: GPUCommandEncoder) => void,
): Promise<Sea> {
  const w = waves(wind, towards);
  const S = GPUBufferUsage.STORAGE;
  const first = filled(device, 'first', w.first, S);
  const beats = filled(device, 'beats', w.beats, S);
  const field = buffer(device, 'field', PATCHES.length * SIDE * SIDE * 32, S);
  const clock = buffer(device, 'clock', 16, GPUBufferUsage.UNIFORM);
  const made = sheet(device, 'waves', [SIDE, SIDE, PATCHES.length * 2], 'rgba16float', {
    stack: true,
    store: true,
    mips: 8,
  });
  const whole = made.texture.createView({ dimension: '2d-array', mipLevelCount: 1 });
  const module = await shader(
    device,
    'waves',
    `const PATCH = array<f32, 3>(${PATCHES.map((p) => p.toFixed(1)).join(', ')});\n${wavesCode}`,
  );
  const C = GPUShaderStage.COMPUTE;
  const layout = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: C, buffer: {} },
      { binding: 1, visibility: C, buffer: { type: 'read-only-storage' } },
      { binding: 2, visibility: C, buffer: { type: 'read-only-storage' } },
      { binding: 3, visibility: C, buffer: { type: 'storage' } },
      { binding: 4, visibility: C, storageTexture: { format: 'rgba16float', viewDimension: '2d-array' } },
    ],
  });
  const line = (entryPoint: string, constants: Record<string, number> = {}) =>
    device.createComputePipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }),
      compute: { module, entryPoint, constants },
    });
  const [stir, rows, columns, finish] = [
    line('stir'),
    line('sum', { ALONG: 1 }),
    line('sum', { ALONG: SIDE }),
    line('finish'),
  ];
  const group = device.createBindGroup({
    layout,
    entries: [
      { binding: 0, resource: { buffer: clock } },
      { binding: 1, resource: { buffer: first } },
      { binding: 2, resource: { buffer: beats } },
      { binding: 3, resource: { buffer: field } },
      { binding: 4, resource: whole },
    ],
  });
  return {
    waves: made,
    steep: w.steep,
    high: w.high,
    stir(encoder, beat) {
      device.queue.writeBuffer(clock, 0, new Float32Array([beat % 4096]));
      const pass = encoder.beginComputePass({ label: 'waves' });
      pass.setBindGroup(0, group);
      pass.setPipeline(stir);
      pass.dispatchWorkgroups(SIDE / 8, SIDE / 8, PATCHES.length);
      for (const l of [rows, columns]) {
        pass.setPipeline(l);
        pass.dispatchWorkgroups(64, SIDE / 64, PATCHES.length * 2);
      }
      pass.setPipeline(finish);
      pass.dispatchWorkgroups(SIDE / 8, SIDE / 8, PATCHES.length);
      pass.end();
      shrink(made.texture, encoder);
    },
  };
}
