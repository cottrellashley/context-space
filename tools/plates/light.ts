import { air, airNumbers } from '../../apps/look/src/air.ts';
import { shader } from '../../apps/look/src/gpu.ts';
import { EARTH } from '../../apps/look/src/view.ts';
import gases from '../../content/forms/air/gases.wgsl?raw';
import reach from '../../content/forms/air/reach.wgsl?raw';

/** How high the Sun stands in each row of the table, in degrees: from the first to the last. */
export const ROWS = { from: -20, to: 70, step: 0.5 };

/**
 * The colours of the light at the height of the cape, for every height of the Sun. For each: what comes from the Sun
 * itself, then the light of the sky from above, from the side of the Sun and from the other side. Three numbers each.
 */
export async function light(device: GPUDevice): Promise<number[]> {
  const { numbers, tables } = await air(device, EARTH);
  const many = (ROWS.to - ROWS.from) / ROWS.step + 1;
  const module = await shader(
    device,
    'light',
    `${airNumbers(0)}
@group(0) @binding(1) var smooth_stop: sampler;
@group(0) @binding(2) var thin_map: texture_2d<f32>;
@group(0) @binding(3) var round_map: texture_2d_array<f32>;
@group(0) @binding(4) var<storage, read_write> rows: array<vec4f>;
fn thin(uv: vec2f) -> vec4f { return textureSampleLevel(thin_map, smooth_stop, uv, 0.0); }
${gases}
${reach}
@compute @workgroup_size(1) fn main(@builtin(global_invocation_id) at: vec3u) {
  let mu = sin(radians(${ROWS.from}.0 + f32(at.x) * ${ROWS.step})); let high = 0.072; let r = state.radius + high;
  let uv = vec2f(inset(sun_to(mu), 64.0), inset(sqrt(high / state.high), 16.0));
  rows[at.x * 4u] = vec4f(air_left(r, mu), 0.0);
  for (var k = 0u; k < 3u; k++) { rows[at.x * 4u + 1u + k] = textureSampleLevel(round_map, smooth_stop, uv, k, 0.0); }
}`,
  );
  const line = device.createComputePipeline({ layout: 'auto', compute: { module } });
  const made = device.createBuffer({ size: many * 64, usage: 0x80 | 0x04 });
  const out = device.createBuffer({ size: many * 64, usage: 0x08 | 0x01 });
  const encoder = device.createCommandEncoder();
  const pass = encoder.beginComputePass();
  pass.setPipeline(line);
  pass.setBindGroup(
    0,
    device.createBindGroup({
      layout: line.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: { buffer: numbers } },
        { binding: 1, resource: device.createSampler({ minFilter: 'linear', magFilter: 'linear' }) },
        { binding: 2, resource: tables.thin.view },
        { binding: 3, resource: tables.round_sky.view },
        { binding: 4, resource: { buffer: made } },
      ],
    }),
  );
  pass.dispatchWorkgroups(many);
  pass.end();
  encoder.copyBufferToBuffer(made, 0, out, 0, many * 64);
  device.queue.submit([encoder.finish()]);
  await out.mapAsync(GPUMapMode.READ);
  const rows = [...new Float32Array(out.getMappedRange())].filter((_, i) => i % 4 < 3);
  return rows.map((x) => Number(x.toPrecision(4)));
}
