/**
 * What the new engine cannot draw yet, and the proofs draw for themselves: strokes of bits that were kept, points of light,
 * and the light that something bright throws on the page round it. All of it goes on top of what the engine drew.
 */
import type { Form } from '@hkp/contract';
import light from '@hkp/contract/wgsl/light.wgsl?raw';
import noise from '@hkp/contract/wgsl/noise.wgsl?raw';
import shared from '@hkp/contract/wgsl/shared.wgsl?raw';
import time from '@hkp/contract/wgsl/time.wgsl?raw';
import type { Brush, Painter } from '@hkp/engine';
import { listsOf, stateOf } from '../../../packages/engine/src/draw/words.ts';
import room from '../../../packages/engine/wgsl/room.wgsl?raw';
import thing from '../../../packages/engine/wgsl/thing.wgsl?raw';
import dots from './dots.wgsl?raw';
import haloed from './halo.wgsl?raw';
import kept from './kept.wgsl?raw';
import lines from './lines.wgsl?raw';
import tone from './tone.wgsl?raw';

/** The page while strokes are laid on it. With 8 bits, the order of the strokes would show as a shimmer. */
export const PAGE = 'rgb10a2unorm';

/** Puts what a form says into lists that the engine can load: it takes them by the name of their file. */
export const withFiles = (
  form: Form,
  files: { readonly [name: string]: string },
  parts: Form['parts'],
): Form => {
  const named = Object.entries(form.lists ?? {}).map(([name, l]) => [name, { ...l, file: files[name]! }]);
  return { ...form, lists: Object.fromEntries(named), parts } as Form;
};

/** Makes a pen for each part of a form that is drawn with strokes, lines or points. `pieces` is how finely a stroke bends. `star` is
 * one more point that belongs to no form: the star that lights them. */
export const pensOf = async (
  device: GPUDevice,
  painter: Painter,
  brush: Brush,
  form: Form,
  pieces: number,
  star?: string,
): Promise<(pass: GPURenderPassEncoder) => void> => {
  const each = form.parts.flatMap((part) => {
    if (part.draw === 'strokes' && 'kept' in part.on) {
      const own = `const PIECES = ${pieces}u;\n${kept}`;
      return [{ shader: part.shader, own, count: part.on.kept, corners: 2 * pieces + 2, hides: false }];
    }
    if (part.draw === 'lines') {
      const own = `const PIECES = ${part.pieces}u;\n${lines}`;
      return [{ shader: part.shader, own, count: part.count, corners: 2 * part.pieces + 2, hides: false }];
    }
    if (part.draw === 'sparks')
      return [
        {
          shader: part.shader,
          own: `const STAR = ${star ? part.count : 1e9}u;\nfn star() -> Spark { return ${star ?? 'Spark()'}; }\n${dots}`,
          count: (part.count as number) + (star ? 1 : 0),
          corners: 4,
          hides: true,
        },
      ];
    return [];
  });
  const pens = await Promise.all(
    each.map(async ({ shader, own, count, corners, hides }) => {
      const words = [
        shared,
        light,
        noise,
        time,
        room,
        stateOf(form),
        thing,
        listsOf(form),
        shader,
        tone,
        own,
      ];
      const code = words.join('\n');
      const module = device.createShaderModule({ code });
      for (const m of (await module.getCompilationInfo()).messages) {
        if (m.type === 'error') throw new Error(`${m.message}\n${code.split('\n')[m.lineNum - 1]?.trim()}`);
      }
      const pipe = await device.createRenderPipelineAsync({
        layout: device.createPipelineLayout({
          bindGroupLayouts: [painter.tray.room, painter.tray.thing, brush.lists.layout],
        }),
        vertex: { module, entryPoint: 'vs' },
        fragment: {
          ...{ module, entryPoint: 'fs' },
          targets: [
            {
              format: PAGE,
              blend: {
                color: { srcFactor: 'one', dstFactor: hides ? 'one-minus-src-alpha' : 'one-minus-src' },
                alpha: { srcFactor: 'zero', dstFactor: 'one' },
              },
            },
          ],
        },
        primitive: { topology: 'triangle-strip' },
        depthStencil: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'greater' },
      });
      return { pipe, count, corners };
    }),
  );
  return (pass) => {
    const [room_, things] = painter.sets!;
    pass.setBindGroup(0, room_, [0]);
    pass.setBindGroup(1, things, [0]);
    pass.setBindGroup(2, brush.lists.set);
    for (const { pipe, count, corners } of pens) {
      pass.setPipeline(pipe);
      pass.draw(corners, count);
    }
  };
};

/**
 * Holds the page, and brings it to the screen with the light that something bright throws round it: the page made smaller
 * step by step, and laid over itself.
 */
export const pageOf = async (device: GPUDevice, painter: Painter, format: GPUTextureFormat) => {
  const module = device.createShaderModule({ code: haloed });
  const whole = (entryPoint: string, to: GPUTextureFormat) =>
    device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: { module, entryPoint: 'whole' },
      fragment: { module, entryPoint, targets: [{ format: to }] },
    });
  const [bright, smaller, last] = await Promise.all([
    whole('bright', 'rgba16float'),
    whole('smaller', 'rgba16float'),
    whole('show', format),
  ]);
  const smooth = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
  const bind = (pipe: GPURenderPipeline, ...from: GPUTexture[]) =>
    device.createBindGroup({
      layout: pipe.getBindGroupLayout(0),
      entries: [
        { binding: 0, resource: smooth },
        ...from.map((t, i) => ({ binding: 1 + i, resource: t.createView() })),
      ],
    });
  let page: GPUTexture | undefined;
  let haloes: GPUTexture[] = [];
  let passes: { readonly to?: GPUTexture; readonly pipe: GPURenderPipeline; readonly set: GPUBindGroup }[] =
    [];
  return {
    /** The page for a screen of this size. */
    of(w: number, h: number): GPUTexture {
      if (page?.width === w && page.height === h) return page;
      for (const t of [page, ...haloes]) t?.destroy();
      const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;
      const made = device.createTexture({ size: [w, h], format: PAGE, usage });
      haloes = [4, 8, 16, 32, 64].map((k) =>
        device.createTexture({ size: [Math.ceil(w / k), Math.ceil(h / k)], format: 'rgba16float', usage }),
      );
      passes = haloes.map((to, i) => {
        const pipe = i ? smaller : bright;
        return { to, pipe, set: bind(pipe, i ? haloes[i - 1]! : made) };
      });
      passes.push({ pipe: last, set: bind(last, made, ...haloes.slice(1)) });
      page = made;
      return made;
    },
    /** Lays strokes over the page, and shows it. */
    show(target: GPUTextureView, strokes: (pass: GPURenderPassEncoder) => void): void {
      const e = device.createCommandEncoder();
      const over = e.beginRenderPass({
        ...painter.timer.pass('strokes'),
        colorAttachments: [{ view: page!.createView(), loadOp: 'load', storeOp: 'store' }],
        depthStencilAttachment: { view: painter.laid.at(-1)!.createView(), depthReadOnly: true },
      });
      strokes(over);
      over.end();
      for (const { to, pipe, set } of passes) {
        const pass = e.beginRenderPass({
          ...painter.timer.pass(to ? 'halo' : 'show'),
          colorAttachments: [{ view: to?.createView() ?? target, loadOp: 'clear', storeOp: 'store' }],
        });
        pass.setPipeline(pipe);
        pass.setBindGroup(0, set);
        pass.draw(3);
        pass.end();
      }
      device.queue.submit([e.finish()]);
    },
  };
};
