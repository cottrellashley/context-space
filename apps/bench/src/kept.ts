/**
 * The same picture, drawn from pictures. What was laid down once is kept and laid down again from there, as if it had come
 * from a file. This shows how much faster that is than a model, and how much room it takes.
 */
import { DEPTH, LAYERS, type Lays, type Tray } from '@hkp/engine';

const code = `
@group(2) @binding(0) var k_colour: texture_2d<f32>;
@group(2) @binding(1) var k_face: texture_2d<f32>;
@group(2) @binding(2) var k_ink: texture_2d<f32>;
@group(2) @binding(3) var k_what: texture_2d<u32>;
@group(2) @binding(4) var k_deep: texture_depth_2d;
struct Laid {
  @location(0) colour: vec4f,
  @location(1) face: vec2f,
  @location(2) ink: vec4f,
  @location(3) what: u32,
  @builtin(frag_depth) deep: f32,
}
@vertex fn whole(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0, 0.0, 1.0);
}
@fragment fn kept(@builtin(position) at: vec4f) -> Laid {
  let p = vec2i(at.xy);
  return Laid(
    textureLoad(k_colour, p, 0), textureLoad(k_face, p, 0).xy, textureLoad(k_ink, p, 0),
    textureLoad(k_what, p, 0).r, textureLoad(k_deep, p, 0),
  );
}`;

/** Only what a thing throws a shadow with. */
export const onlyShade = (of: Lays): Lays => ({
  ...{ size: of.size, structs: of.structs },
  draw: (pass, shade) => {
    if (shade !== undefined) of.draw(pass, shade);
  },
});

/** Keeps what was laid down last. `of` is any thing in it, and only says how large the numbers of a thing are. */
export const kept = (
  { device, room, thing }: Tray,
  laid: readonly GPUTexture[],
  of: Lays,
): Lays & { readonly bytes: number } => {
  const layers = laid.map((t) =>
    device.createTexture({
      ...{ size: [t.width, t.height], format: t.format },
      usage: GPUTextureUsage.COPY_DST | GPUTextureUsage.TEXTURE_BINDING,
    }),
  );
  const encoder = device.createCommandEncoder();
  for (const [i, texture] of laid.entries())
    encoder.copyTextureToTexture({ texture }, { texture: layers[i]! }, [texture.width, texture.height]);
  device.queue.submit([encoder.finish()]);

  const layout = device.createBindGroupLayout({
    entries: (['float', 'float', 'float', 'uint', 'depth'] as const).map((sampleType, binding) => ({
      ...{ binding, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType } },
    })),
  });
  const module = device.createShaderModule({ code });
  const pipe = device.createRenderPipeline({
    layout: device.createPipelineLayout({ bindGroupLayouts: [room, thing, layout] }),
    vertex: { module, entryPoint: 'whole' },
    fragment: { module, entryPoint: 'kept', targets: LAYERS.map((format) => ({ format })) },
    depthStencil: { format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater' },
  });
  const set = device.createBindGroup({
    layout,
    entries: layers.map((t, binding) => ({ binding, resource: t.createView() })),
  });
  return {
    ...{ size: of.size, structs: of.structs },
    bytes: layers.reduce((sum, t) => sum + t.width * t.height * 4, 0),
    draw: (pass, shade) => {
      if (shade !== undefined) return;
      pass.setPipeline(pipe);
      pass.setBindGroup(2, set);
      pass.draw(3);
    },
  };
};
