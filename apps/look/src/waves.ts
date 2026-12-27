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

export async function sea(device: GPUDevice, wind: number, towards: number): Promise<Sea> {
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
  // each coarser picture of the waves is made of the one before, for all layers at once
  const halves = await shader(
    device,
    'halves',
    `@group(0) @binding(0) var from_: texture_2d_array<f32>; @group(0) @binding(1) var to_: texture_storage_2d_array<rgba16float, write>;
    @compute @workgroup_size(8, 8) fn half(@builtin(global_invocation_id) at: vec3u) {
      if (any(at.xy >= textureDimensions(to_))) { return; }
      var sum = vec4f(0.0); for (var i = 0u; i < 4u; i++) { sum += textureLoad(from_, at.xy * 2u + vec2u(i & 1u, i >> 1u), at.z, 0); }
      textureStore(to_, at.xy, at.z, sum * 0.25);
    }`,
  );
  const halve = device.createComputePipeline({ layout: 'auto', compute: { module: halves } });
  const mips = Array.from({ length: made.texture.mipLevelCount - 1 }, (_, i) =>
    device.createBindGroup({
      layout: halve.getBindGroupLayout(0),
      entries: [i, i + 1].map((baseMipLevel, binding) => ({
        binding,
        resource: made.texture.createView({ dimension: '2d-array', baseMipLevel, mipLevelCount: 1 }),
      })),
    }),
  );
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
      pass.setPipeline(halve);
      for (const [i, m] of mips.entries()) {
        pass.setBindGroup(0, m);
        const n = Math.ceil((SIDE >> (i + 1)) / 8);
        pass.dispatchWorkgroups(n, n, PATCHES.length * 2);
      }
      pass.end();
    },
  };
}
