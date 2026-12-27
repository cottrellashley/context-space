/**
 * Draws the great impact from its form. The new engine lays down the faces of the worlds and draws them with its ink. What it
 * cannot do yet is done here: the ways of bits that were kept, and how far the eye closes when a world glows.
 */
import {
  type Form,
  type Frame,
  type Moment,
  metres,
  moment,
  type Now,
  type Record,
  reader,
  SECONDS,
  secondsLater,
  type Track,
  type Vec3,
  type View,
} from '@hkp/contract';
import light from '@hkp/contract/wgsl/light.wgsl?raw';
import noise from '@hkp/contract/wgsl/noise.wgsl?raw';
import shared from '@hkp/contract/wgsl/shared.wgsl?raw';
import time from '@hkp/contract/wgsl/time.wgsl?raw';
import { Brush, heldNow, Painter, type Picture, roomOf, STRAIGHT, unit } from '@hkp/engine';
import { listsOf, stateOf } from '../../../packages/engine/src/draw/words.ts';
import room from '../../../packages/engine/wgsl/room.wgsl?raw';
import thing from '../../../packages/engine/wgsl/thing.wgsl?raw';
import haloed from './halo.wgsl?raw';
import kept from './kept.wgsl?raw';

/** The page while strokes are laid on it. With 8 bits, the order of the strokes would show as a shimmer. */
const PAGE = 'rgb10a2unorm';
const EARTH = metres('6371 km');
/** The way to the Sun in the axes of the computation, and what arrives from it. It was a third weaker than today. */
const SUN: Vec3 = unit([-0.62, -0.7, 0.36]);
const SUNLIGHT: Vec3 = [0.7, 0.7, 0.7];

const FRAME = { id: 'earth-moon', kind: 'space' } as unknown as Frame;

export interface Look {
  /** Hours since the two worlds touched. */
  readonly hour: number;
  /** Degrees round and up, and how many radii of the Earth the view is wide. */
  readonly turn: number;
  readonly lift: number;
  readonly across: number;
  /** Hours that go by in a second. */
  readonly pace?: number;
}

export const makeRun = async (
  device: GPUDevice,
  form: Form,
  record: Record,
  file: (name: string) => Promise<ArrayBuffer>,
  format: GPUTextureFormat,
) => {
  const painter = await Painter.make(device, PAGE);
  // the engine takes lists by the name of their file, and only what is solid
  const lists = Object.fromEntries(
    Object.entries(form.lists ?? {}).map(([name, l]) => [name, { ...l, file: record.files![name]! }]),
  );
  const brush = await Brush.make(
    painter.tray,
    { ...form, lists, parts: form.parts.filter((p) => p.draw === 'solid') } as Form,
    file,
  );
  const numbers = Object.fromEntries(
    Object.entries(form.asks ?? {}).map(([name, ask]) => {
      const track = record.numbers?.[name] as Track | undefined;
      return [name, track === undefined ? () => ask.usual! : reader(track)];
    }),
  );
  // how much of the Earth has melted at each kept moment, and how hot that is
  const middles = new Float32Array(await file(record.files!.middles!));
  const dazzle = (hour: number): number => {
    const rows = middles.length / 40;
    let k = 0;
    while (k < rows - 2 && middles[(k + 1) * 40 + 3]! <= hour) k++;
    const [a, b] = [middles[k * 40 + 3]!, middles[(k + 1) * 40 + 3]!];
    const f = Math.min(1, Math.max(0, (hour - a) / (b - a)));
    const [much, warm] = [36, 37].map((i) => middles[k * 40 + i]! * (1 - f) + middles[(k + 1) * 40 + i]! * f);
    const heat = 250 * 2 ** (6 * warm!);
    const face = 1150 + 1250 * (1 - Math.exp(-Math.max(heat - 2300, 0) / 3000));
    return (much! * 46_239 * Math.expm1(26_560 / 5772)) / Math.expm1(26_560 / face);
  };

  const strokes = form.parts.find((p) => p.draw === 'strokes')!;
  const count = 'kept' in strokes.on ? strokes.on.kept : 0;
  const code = [shared, light, noise, time, room, stateOf(form), thing, listsOf(form), strokes.shader, kept];
  const module = device.createShaderModule({ code: code.join('\n') });
  for (const m of (await module.getCompilationInfo()).messages) {
    if (m.type === 'error')
      throw new Error(`${m.message}\n${code.join('\n').split('\n')[m.lineNum - 1]?.trim()}`);
  }
  const pen = await device.createRenderPipelineAsync({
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
            color: { srcFactor: 'one', dstFactor: 'one-minus-src' },
            alpha: { srcFactor: 'zero', dstFactor: 'one' },
          },
        },
      ],
    },
    primitive: { topology: 'triangle-strip' },
    depthStencil: { format: 'depth32float', depthWriteEnabled: false, depthCompare: 'greater' },
  });
  // the light that melted rock throws on the page round it: the page, made smaller step by step
  const halo = device.createShaderModule({ code: haloed });
  const whole = (entryPoint: string, to: GPUTextureFormat) =>
    device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: { module: halo, entryPoint: 'whole' },
      fragment: { module: halo, entryPoint, targets: [{ format: to }] },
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
  const touched = moment((record.body as { touched: string }).touched);
  /** Everything that a picture of the impact follows from. */
  const picture = ({ hour, turn, lift, across, pace = 0 }: Look, w: number, h: number): Picture => {
    const when: Moment = secondsLater(touched, hour * 3600);
    const wide = across * EARTH;
    const view: View = { ...{ in: 'earth-moon', at: [0, 0, 0], across: wide, when }, turn, lift };
    const r = roomOf(view, FRAME, { turn: 0, lift: 45 }, [w, h]);
    const held = heldNow(when, wide, [0, 0, 0], 'earth-moon');
    const now: Now = { ...held, pace: (pace * 3600) / SECONDS, shutter: (Math.abs(pace) * 60) / SECONDS };
    const told = Object.fromEntries(Object.entries(numbers).map(([name, f]) => [name, f(when) as number]));
    const state = brush.state(now, record, EARTH, told);
    // an eye closes as things get brighter, but not all the way
    const exposure = 1.15 * (1 + dazzle(state.hour as number) / 0.3) ** -0.66;
    return {
      ...{ room: r, now },
      light: { sun: SUN, sunlight: SUNLIGHT, sky: [0.004, 0.004, 0.005], exposure, night: 1 },
      things: [{ brush, pose: { at: [0, 0, 0], axes: STRAIGHT, by: 1 / across }, state }],
      shaded: { half: [7 / across, 7 / across], low: -2 / across, high: 2 / across },
      hollow: 0.01,
    };
  };

  return {
    painter,
    bytes: () => brush.bytes + painter.bytes,
    draw(target: GPUTextureView, w: number, h: number, look: Look): void {
      if (page?.width !== w || page.height !== h) {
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
      }
      painter.paint(page.createView(), w, h, picture(look, w, h));
      const e = device.createCommandEncoder();
      const over = e.beginRenderPass({
        ...painter.timer.pass('strokes'),
        colorAttachments: [{ view: page.createView(), loadOp: 'load', storeOp: 'store' }],
        depthStencilAttachment: { view: painter.laid.at(-1)!.createView(), depthReadOnly: true },
      });
      const [room_, things] = painter.sets;
      over.setPipeline(pen);
      over.setBindGroup(0, room_);
      over.setBindGroup(1, things!, [0]);
      over.setBindGroup(2, brush.lists.set);
      over.draw(18, count);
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
