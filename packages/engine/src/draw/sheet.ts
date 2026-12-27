import { type Moment, SECONDS, type Strokes } from '@hkp/contract';
import { compiled, DEPTH, type GasSeen, type Making, type PartOnChip } from './part.ts';
import { PAGE } from './pens.ts';
import { sheetOf } from './words.ts';

/** The most tiles and strokes, as `sheet.wgsl` has them. */
const TILES = 8192;
const STROKES = 65_536;
/** How many times the tree is opened. */
const LEVELS = 14;
const POWERS = 49;

/** Strokes on a sheet that flows. They are chosen anew for every picture, so each brush can hold only one such thing. */
export const sheetOnChip = async (
  { tray: { device, room, thing }, form, own }: Making,
  part: Strokes,
  sheet: readonly [number, number],
): Promise<PartOnChip> => {
  const { VERTEX, COMPUTE } = GPUShaderStage;
  const { STORAGE, COPY_DST, INDIRECT } = GPUBufferUsage;
  const buffer = (label: string, size: number, more = 0) =>
    device.createBuffer({ label, size, usage: STORAGE | COPY_DST | more });
  const clocks = buffer('clocks', POWERS * 16);
  const tiles = buffer('tiles', TILES * 16);
  const chosen = buffer('chosen tiles', TILES * 16);
  const heads = buffer('heads', 32);
  const goes = buffer('goes', 48, INDIRECT);
  const strokes = buffer('strokes', STROKES * 48);

  const seen = [0, 1].map((binding) => ({ binding, visibility: COMPUTE | VERTEX, texture: {} }));
  const rows = (first: number, visibility: number, ...kinds: ('read' | 'write')[]) =>
    kinds.map((k, i) => ({
      ...{ binding: first + i, visibility },
      buffer: { type: k === 'read' ? ('read-only-storage' as const) : ('storage' as const) },
    }));
  const laid = {
    next: device.createBindGroupLayout({ entries: rows(0, COMPUTE, 'write', 'write') }),
    grow: device.createBindGroupLayout({ entries: rows(0, COMPUTE, 'write', 'write', 'write') }),
    pick: device.createBindGroupLayout({
      entries: [...seen, ...rows(2, COMPUTE, 'read', 'write', 'write', 'read')],
    }),
    draw: device.createBindGroupLayout({ entries: [...seen, ...rows(2, VERTEX, 'read')] }),
  };
  const bind = (layout: GPUBindGroupLayout, ...all: (GPUBuffer | GPUTextureView)[]) =>
    device.createBindGroup({
      layout,
      entries: all.map((x, binding) => ({
        binding,
        resource: x instanceof GPUBuffer ? { buffer: x } : x,
      })),
    });
  const layoutOf = (last: GPUBindGroupLayout) =>
    device.createPipelineLayout({ bindGroupLayouts: [room, thing, own, last] });
  const shaders = sheetOf(form, part, sheet);
  const compute = async (name: 'next' | 'grow' | 'pick') =>
    device.createComputePipelineAsync({
      layout: layoutOf(laid[name]),
      compute: { module: await compiled(device, shaders[name]) },
    });
  const module = await compiled(device, shaders.draw);
  const [next, grow, pick, draw] = await Promise.all([
    ...[compute('next'), compute('grow'), compute('pick')],
    device.createRenderPipelineAsync({
      layout: layoutOf(laid.draw),
      vertex: { module, entryPoint: 'vs' },
      fragment: {
        ...{ module, entryPoint: 'fs' },
        targets: [
          {
            format: PAGE,
            // light on light. The chip hands out strokes in any order, and with this sum the order does not matter
            blend: {
              color: { srcFactor: 'one', dstFactor: 'one-minus-src' },
              alpha: { srcFactor: 'zero', dstFactor: 'one' },
            },
          },
        ],
      },
      primitive: { topology: 'triangle-strip' },
      depthStencil: { format: DEPTH, depthWriteEnabled: false, depthCompare: 'greater' },
    }),
  ] as const);
  const [toNext, toGrow] = [bind(laid.next, heads, goes), bind(laid.grow, heads, tiles, chosen)];
  /** What depends on the pictures of the gas, which are made again when the screen changes. */
  let held: { readonly seen: GasSeen; readonly pick: GPUBindGroup; readonly draw: GPUBindGroup } | undefined;

  // the tree starts with the tiles of the coarsest strokes
  const [across, along] = [Math.ceil(sheet[0] / 16), Math.ceil(sheet[1] / 4)];
  const first = new Uint32Array(across * along * 4);
  for (let i = 0; i < across * along; i++) first.set([0, i % across, Math.floor(i / across), 0], i * 4);
  const start = new Uint32Array([0, across * along, 0, 0, 0, 0, 0, 0]);

  return {
    ...{
      bytes: [clocks, tiles, chosen, heads, goes, strokes].reduce((sum, b) => sum + b.size, 0),
      over: true,
    },
    ready({ encoder, now, timer, bind: common, seen: s }) {
      if (!s) return;
      if (held?.seen !== s) {
        held = {
          seen: s,
          pick: bind(laid.pick, s.light, s.marks, chosen, heads, strokes, clocks),
          draw: bind(laid.draw, s.light, s.marks, strokes),
        };
      }
      device.queue.writeBuffer(clocks, 0, clocksAt(now.when, now.pace));
      device.queue.writeBuffer(tiles, 0, first);
      device.queue.writeBuffer(heads, 0, start);
      const pass = encoder.beginComputePass(timer.pass('choosing strokes') as GPUComputePassDescriptor);
      common(pass);
      const count = () => {
        pass.setPipeline(next);
        pass.setBindGroup(3, toNext);
        pass.dispatchWorkgroups(1);
      };
      for (let k = 0; k < LEVELS; k++) {
        count();
        pass.setPipeline(grow);
        pass.setBindGroup(3, toGrow);
        pass.dispatchWorkgroupsIndirect(goes, 0);
      }
      count();
      pass.setPipeline(pick);
      pass.setBindGroup(3, held.pick);
      pass.dispatchWorkgroupsIndirect(goes, 16);
      count();
      pass.end();
    },
    draw(pass, to) {
      if (to !== 'over' || !held) return;
      pass.setPipeline(draw);
      pass.setBindGroup(3, held.draw);
      pass.drawIndirect(goes, 32);
      pass.setBindGroup(3, held.seen.set);
    },
  };
};

/**
 * One clock for each length of stay, in powers of two of a year. It is how far through its life a bit is, how many lives
 * went before, and how far the strokes stand still because their lives are too short to be followed.
 */
const clocksAt = (when: Moment, pace: number): Float32Array<ArrayBuffer> => {
  const out = new Float32Array(POWERS * 4);
  for (let i = 0; i < POWERS; i++) {
    const days = 2 ** (i - 24) * (SECONDS / 86_400);
    // whole lives are taken off the days first, so nothing is lost
    const lives = Math.floor(when.day / days) + 0;
    const rest = (when.day - lives * days + when.second / 86_400) / days;
    const seconds = Math.log2(2 ** (i - 24) / Math.max(Math.abs(pace), 1e-12));
    const still = pace ? Math.min(1, Math.max(0, 0.5 - seconds)) : 0;
    out.set([rest % 1, (((lives + Math.floor(rest)) % 65_536) + 65_536) % 65_536, still, 0], i * 4);
  }
  return out;
};
