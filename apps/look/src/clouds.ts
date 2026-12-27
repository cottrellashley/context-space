import { shader } from './gpu.ts';

const SIDE = 128;

/** The rolling shapes that clouds are cut from, worked out once. */
export async function rolled(device: GPUDevice, code: string): Promise<GPUTextureView> {
  const mips = 6;
  const texture = device.createTexture({
    label: 'rolls',
    size: [SIDE, SIDE, SIDE],
    dimension: '3d',
    format: 'rgba8unorm',
    mipLevelCount: mips,
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING,
  });
  const line = (module: GPUShaderModule, entryPoint: string) =>
    device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint } });
  const [first, smaller] = await Promise.all([
    shader(device, 'roll', code).then((m) => line(m, 'roll')),
    shader(
      device,
      'roll smaller',
      `@group(0) @binding(0) var out: texture_storage_3d<rgba8unorm, write>; @group(0) @binding(1) var source: texture_3d<f32>;
      @compute @workgroup_size(4, 4, 4) fn half(@builtin(global_invocation_id) id: vec3u) {
        var sum = vec4f(0.0); for (var i = 0u; i < 8u; i++) { sum += textureLoad(source, id * 2u + vec3u(i & 1u, (i >> 1u) & 1u, i >> 2u), 0); }
        textureStore(out, id, sum / 8.0);
      }`,
    ).then((m) => line(m, 'half')),
  ]);
  const view = (mip: number) => texture.createView({ baseMipLevel: mip, mipLevelCount: 1 });
  const encoder = device.createCommandEncoder();
  for (let mip = 0; mip < mips; mip++) {
    const pipeline = mip === 0 ? first : smaller;
    const pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(
      0,
      device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [
          { binding: 0, resource: view(mip) },
          ...(mip > 0 ? [{ binding: 1, resource: view(mip - 1) }] : []),
        ],
      }),
    );
    const n = Math.ceil((SIDE >> mip) / 4);
    pass.dispatchWorkgroups(n, n, n);
    pass.end();
  }
  device.queue.submit([encoder.finish()]);
  return texture.createView();
}
