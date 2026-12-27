/**
 * Draws one form by itself: its steps, its gas and its strokes, in the ink look. It is a proof and not the engine. It
 * shows what the disc costs when it is told through the contract, and whether it still looks right.
 */
import {
  beatOf,
  type Form,
  type Keys,
  later,
  type Moment,
  metres,
  moment,
  type Now,
  type Picture,
  type Record,
  reader,
  SECONDS,
  type Track,
  years,
} from '@hkp/contract';
import light from '../../../packages/contract/wgsl/light.wgsl?raw';
import noise from '../../../packages/contract/wgsl/noise.wgsl?raw';
import shared from '../../../packages/contract/wgsl/shared.wgsl?raw';
import time from '../../../packages/contract/wgsl/time.wgsl?raw';
import gas from './gas.wgsl?raw';
import nextRound from './next.wgsl?raw';
import page from './page.wgsl?raw';
import show from './show.wgsl?raw';
import sparks from './sparks.wgsl?raw';
import strokes from './strokes.wgsl?raw';
import tone from './tone.wgsl?raw';
import tree from './tree.wgsl?raw';

const AU = metres('1 au');
const HALF = 'rgba16float';
/** The page while strokes are laid on it. With 8 bits, the order of the strokes would show as a shimmer. */
const FINE = 'rgb10a2unorm';
const NUMBERS = 12;
const POWERS = 49;
const MOST_TILES = 8192;
const MOST_STROKES = 65536;
const LEVELS = 14;

export interface Look {
  /** Where the eye is, and what it looks at, in au. */
  readonly eye: readonly number[];
  readonly target: readonly number[];
  readonly fov: number;
}
/** The star in the middle: its light against the Sun of today, and its radius in metres. */
export interface Star {
  readonly light: number;
  readonly warmth: number;
  readonly radius: number;
}

const kindOf = (p: Picture) => p.shape ?? 'flat';
const VIEW = { flat: '2d', solid: '3d', cube: 'cube', stack: '2d-array' } as const;
const TYPE = {
  flat: 'texture_2d',
  solid: 'texture_3d',
  cube: 'texture_cube',
  stack: 'texture_2d_array',
} as const;

export async function makeRun(
  device: GPUDevice,
  form: Form,
  record: Record,
  file: (name: string) => Promise<ArrayBuffer>,
  format: GPUTextureFormat,
  share = 0.25,
  /** How long the steps through the gas are, against what the form asks for. Less than 1 to see how right they are. */
  stretched = 1,
) {
  const pictures = Object.entries(form.pictures ?? {});
  const lists = Object.entries(form.lists ?? {});
  const gives = Object.entries(form.gives ?? {});
  const all = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT | GPUShaderStage.COMPUTE;

  // ---- what the shaders of the form find in front of them ----
  const front = (last?: string) => {
    let at = 3;
    const code = [shared, time, noise, light];
    code.push(
      `struct State { ${gives.map(([n, k]) => `${n}: ${k}`).join(', ')} }`,
      'var<private> state: State;',
    );
    code.push(`@group(0) @binding(0) var<uniform> raw: array<vec4f, ${NUMBERS + gives.length}>;
@group(0) @binding(1) var stops: sampler;
@group(0) @binding(2) var repeats: sampler;`);
    const swizzle = { f32: '.x', vec2f: '.xy', vec3f: '.xyz', vec4f: '', u32: '.x' } as const;
    code.push(`fn begin() {
  now = Now(raw[0].x, raw[0].y, raw[0].z, raw[0].w, raw[1].x, raw[1].y, raw[1].z);
  eye = Eye(raw[2].xyz, raw[2].w, raw[3].xyz, raw[3].w, raw[4].xyz, raw[4].w);
  lamp = Lamp(raw[5].xyz, raw[5].w, raw[6].xyz, raw[6].w, raw[7].xyz);
  state = State(${gives.map(([, k], i) => `raw[${NUMBERS + i}]${swizzle[k]}`).join(', ')});
}
fn sunlight(p: vec3f) -> vec3f { let d = p - lamp.at; return lamp.light / max(dot(d, d), lamp.radius * lamp.radius); }
fn skylight(n: vec3f) -> vec3f { return vec3f(0.0); }`);
    const read = (n: string, p: Picture, map: string) => {
      const s = p.edge === 'repeat' ? 'repeats' : 'stops';
      return {
        flat: `fn ${n}(uv: vec2f) -> vec4f { return textureSampleLevel(${map}, ${s}, uv, 0.0); }`,
        solid: `fn ${n}(p: vec3f) -> vec4f { return textureSampleLevel(${map}, ${s}, p, 0.0); }`,
        cube: `fn ${n}(toward: vec3f) -> vec4f { return textureSampleLevel(${map}, ${s}, toward, 0.0); }`,
        stack: `fn ${n}(uv: vec2f, layer: u32) -> vec4f { return textureSampleLevel(${map}, ${s}, uv, layer, 0.0); }`,
      }[kindOf(p)];
    };
    for (const [n, p] of pictures) {
      // while a picture is being filled, only what the round before has left of it can be read
      const name = n === last ? `${n}_last` : n;
      code.push(
        `@group(0) @binding(${at++}) var ${name}_map: ${TYPE[kindOf(p)]}<f32>;`,
        read(name, p, `${name}_map`),
      );
    }
    for (const [n, l] of lists) {
      code.push(`@group(0) @binding(${at++}) var<storage, read> ${n}_list: array<${l.of}>;`);
      code.push(`fn ${n}(i: u32) -> ${l.of} { return ${n}_list[i]; }`);
    }
    return code.join('\n');
  };
  const plainFront = front();

  // ---- pictures and lists ----
  const from = (r: { file?: string; from?: string }) => file(r.from ? record.files![r.from]! : r.file!);
  const made = new Map<string, GPUTexture[]>();
  for (const [name, p] of pictures) {
    const [width, height, deep = 1] = p.size!;
    const texture = () =>
      device.createTexture({
        ...{ label: name, size: [width, height, deep], format: p.format as GPUTextureFormat },
        dimension: kindOf(p) === 'solid' ? '3d' : '2d',
        usage:
          GPUTextureUsage.TEXTURE_BINDING |
          GPUTextureUsage.COPY_DST |
          ('step' in p ? GPUTextureUsage.STORAGE_BINDING : 0),
      });
    const rounds = form.steps?.find((s) => s.fills === name)?.rounds ?? 1;
    const t = rounds > 1 ? [texture(), texture()] : [texture()];
    made.set(name, t);
    if ('step' in p) continue;
    const bytes = await from(p);
    const row = bytes.byteLength / height / deep;
    device.queue.writeTexture({ texture: t[0]! }, bytes, { bytesPerRow: row, rowsPerImage: height }, [
      width,
      height,
      deep,
    ]);
  }
  const buffer = (size: number, usage: number, label = '') =>
    device.createBuffer({ size, usage: usage | GPUBufferUsage.COPY_DST, label });
  const rows = new Map<string, GPUBuffer>();
  for (const [name, l] of lists) {
    if ('step' in l || 'make' in l) throw new Error('This proof has only lists that come from a file.');
    const bytes = await from(l);
    const b = buffer(bytes.byteLength, GPUBufferUsage.STORAGE, name);
    device.queue.writeBuffer(b, 0, bytes);
    rows.set(name, b);
  }

  const raw = new Float32Array((NUMBERS + gives.length) * 4);
  const uniform = buffer(raw.byteLength, GPUBufferUsage.UNIFORM);
  const sampler = (addressMode: GPUAddressMode) =>
    device.createSampler({
      ...{ magFilter: 'linear', minFilter: 'linear' },
      ...{ addressModeU: addressMode, addressModeV: addressMode, addressModeW: addressMode },
    });
  const [stops, repeats] = [sampler('clamp-to-edge'), sampler('repeat')];
  const layout0 = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: all, buffer: {} },
      { binding: 1, visibility: all, sampler: {} },
      { binding: 2, visibility: all, sampler: {} },
      ...pictures.map(([, p], i) => ({
        ...{ binding: 3 + i, visibility: all },
        texture: { viewDimension: VIEW[kindOf(p)] },
      })),
      ...lists.map((_, i) => ({
        ...{ binding: 3 + pictures.length + i, visibility: all },
        buffer: { type: 'read-only-storage' as const },
      })),
    ],
  });
  const spare = new Map<string, GPUTexture>();
  /** The bindings of group 0. While a picture is filled, its place holds what the round before left. */
  const bind0 = (filling?: string, last?: GPUTexture) =>
    device.createBindGroup({
      layout: layout0,
      entries: [
        { binding: 0, resource: { buffer: uniform } },
        { binding: 1, resource: stops },
        { binding: 2, resource: repeats },
        ...pictures.map(([n, p], i) => {
          let t = made.get(n)![0]!;
          if (n === filling) {
            if (!last && !spare.has(n)) {
              const solid = kindOf(p) === 'solid';
              const [size, dimension] = [[1, 1, 1], solid ? ('3d' as const) : ('2d' as const)];
              spare.set(
                n,
                device.createTexture({
                  size,
                  dimension,
                  format: HALF,
                  usage: GPUTextureUsage.TEXTURE_BINDING,
                }),
              );
            }
            t = last ?? spare.get(n)!;
          }
          return { binding: 3 + i, resource: t.createView({ dimension: VIEW[kindOf(p)] }) };
        }),
        ...lists.map(([n], i) => ({
          ...{ binding: 3 + pictures.length + i, resource: { buffer: rows.get(n)! } },
        })),
      ],
    });
  const group0 = bind0();

  // ---- the steps of the form ----
  interface Ready {
    readonly pipeline: GPUComputePipeline;
    readonly groups: readonly GPUBindGroup[];
    readonly size: readonly number[];
  }
  const steps: { name: string; rounds: Ready[] }[] = [];
  for (const s of form.steps ?? []) {
    const p = form.pictures![s.fills]!;
    const solid = kindOf(p) === 'solid';
    const kind = solid ? '3d' : '2d';
    const [width, height, deep = 1] = p.size!;
    const outLayout = device.createBindGroupLayout({
      entries: [
        {
          ...{ binding: 0, visibility: GPUShaderStage.COMPUTE },
          storageTexture: { format: p.format as GPUTextureFormat, viewDimension: kind },
        },
      ],
    });
    const module = device.createShaderModule({
      label: s.fills,
      code: `${front(s.fills)}
override LAP: u32 = 0u;
var<private> lap: u32;
@group(1) @binding(0) var filled: texture_storage_${kind}<${p.format}, write>;
${s.shader}
@compute @workgroup_size(8, 8) fn filling(@builtin(global_invocation_id) id: vec3u) {
  begin();
  lap = LAP;
  textureStore(filled, id${solid ? '' : '.xy'}, fill(id));
}`,
    });
    const laps = s.rounds ?? 1;
    const t = made.get(s.fills)!;
    steps.push({
      name: s.fills,
      rounds: Array.from({ length: laps }, (_, k) => {
        // the last round has to end in the first of the two
        const into = t[(laps - 1 - k) % t.length]!;
        const before = t.length > 1 ? t[(laps - k) % 2]! : undefined;
        return {
          pipeline: device.createComputePipeline({
            layout: device.createPipelineLayout({ bindGroupLayouts: [layout0, outLayout] }),
            compute: { module, constants: { LAP: k } },
          }),
          groups: [
            bind0(s.fills, before),
            device.createBindGroup({
              layout: outLayout,
              entries: [{ binding: 0, resource: into.createView({ dimension: kind }) }],
            }),
          ],
          size: [Math.ceil(width / 8), Math.ceil(height / 8), deep],
        };
      }),
    });
  }

  // ---- gas, strokes and the page ----
  const volume = form.parts.find((p) => p.draw === 'volume')!;
  const flow = form.parts.find((p) => p.draw === 'strokes')!;
  const glow = form.parts.find((p) => p.draw === 'sparks')!;
  if (!('box' in volume.within) || !('sheet' in flow.on))
    throw new Error('This proof needs a box and a sheet.');
  const sheet = flow.on.sheet;
  const storage = (size: number, more = 0, label = '') => buffer(size, GPUBufferUsage.STORAGE | more, label);
  const clocks = storage(POWERS * 16, 0, 'clocks');
  const tiles = storage(MOST_TILES * 16, 0, 'tiles');
  const chosen = storage(MOST_TILES * 16, 0, 'chosen');
  const heads = storage(32, GPUBufferUsage.COPY_SRC, 'heads');
  const goes = storage(48, GPUBufferUsage.INDIRECT, 'goes');
  const bits = storage(MOST_STROKES * 64, 0, 'strokes');
  const lamps = storage(160, 0, 'lamps');
  type Entry = 'read' | 'write' | 'texture';
  const layoutOf = (visibility: number, ...kinds: Entry[]) =>
    device.createBindGroupLayout({
      entries: kinds.map((k, binding) => ({
        ...{ binding, visibility },
        ...(k === 'texture'
          ? { texture: {} }
          : { buffer: { type: k === 'read' ? ('read-only-storage' as const) : ('storage' as const) } }),
      })),
    });
  const groupOf = (layout: GPUBindGroupLayout, ...r: (GPUBuffer | GPUTexture)[]) =>
    device.createBindGroup({
      layout,
      entries: r.map((x, binding) => ({
        binding,
        resource: 'createView' in x ? x.createView() : { buffer: x },
      })),
    });
  const pipes = (layout: GPUBindGroupLayout) =>
    device.createPipelineLayout({ bindGroupLayouts: [layout0, layout] });
  const compute = (label: string, code: string, entryPoint: string, layout: GPUBindGroupLayout) =>
    device.createComputePipeline({
      ...{ label, layout: pipes(layout) },
      compute: { module: device.createShaderModule({ label, code: `${plainFront}\n${code}` }), entryPoint },
    });
  const draw = (
    label: string,
    code: string,
    layout: GPUBindGroupLayout,
    targets: GPUColorTargetState[],
    topology: GPUPrimitiveTopology = 'triangle-list',
  ) => {
    const module = device.createShaderModule({ label, code: `${plainFront}\n${code}` });
    return device.createRenderPipeline({
      ...{ label, layout: pipes(layout), primitive: { topology } },
      ...{ vertex: { module }, fragment: { module, targets } },
    });
  };
  const F = GPUShaderStage.FRAGMENT;
  const V = GPUShaderStage.VERTEX;
  const C = GPUShaderStage.COMPUTE;
  const laid = {
    gas: layoutOf(F),
    lamps: layoutOf(C, 'write'),
    tree: layoutOf(C, 'write', 'write', 'write'),
    next: layoutOf(C, 'write', 'write'),
    pick: layoutOf(C, 'read', 'write', 'write', 'read', 'texture', 'texture'),
    lines: layoutOf(V, 'read', 'texture'),
    page: layoutOf(F, 'texture', 'texture', 'read'),
    show: layoutOf(F, 'texture'),
  };
  const box = `const BOX: vec3f = vec3f(${volume.within.box.join(', ')});\nconst STRETCHED: f32 = ${stretched.toFixed(4)};\nconst SHARE: f32 = ${share.toFixed(4)};`;
  const bounds = `const SHEET: vec2f = vec2f(${sheet.join('.0, ')}.0);\nconst MOST_TILES: u32 = ${MOST_TILES}u;\nconst MOST_STROKES: u32 = ${MOST_STROKES}u;`;
  const pipe = {
    gas: draw('gas', `${volume.shader}\n${box}\n${gas}`, laid.gas, [{ format: HALF }, { format: HALF }]),
    lamps: compute('lamps', `${volume.shader}\n${box}\n${gas}`, 'lamps_through', laid.lamps),
    sparks: compute('sparks', `${glow.shader}\n${sparks}`, 'sparks', laid.lamps),
    next: compute('next', `${bounds}\n${nextRound}`, 'next', laid.next),
    grow: compute('grow', `${flow.shader}\n${bounds}\n${tree}`, 'grow', laid.tree),
    pick: compute('pick', `${flow.shader}\n${bounds}\n${tone}\n${strokes}`, 'pick', laid.pick),
    page: draw('page', `${tone}\n${page}`, laid.page, [{ format: FINE }]),
    show: draw('show', show, laid.show, [{ format }]),
    lines: draw(
      'lines',
      `${flow.shader}\n${bounds}\n${tone}\n${strokes}`,
      laid.lines,
      [
        {
          format: FINE,
          // light on light. The chip hands out strokes in any order, and with this sum the order does not matter
          blend: {
            color: { srcFactor: 'one', dstFactor: 'one-minus-src' },
            alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' },
          },
        },
      ],
      'triangle-strip',
    ),
  };
  const groups = {
    gas: groupOf(laid.gas),
    lamps: groupOf(laid.lamps, lamps),
    next: groupOf(laid.next, heads, goes),
    tree: groupOf(laid.tree, heads, tiles, chosen),
  };

  let [W, H] = [0, 0];
  let seen: {
    light: GPUTexture;
    depth: GPUTexture;
    pick: GPUBindGroup;
    lines: GPUBindGroup;
    page: GPUBindGroup;
    paper: GPUTexture;
    show: GPUBindGroup;
  };
  const resize = (w: number, h: number) => {
    [W, H] = [w, h];
    const usage =
      GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC;
    // what was made for another size would only fill the memory
    if (seen) for (const t of [seen.light, seen.depth, seen.paper]) t.destroy();
    const target = () =>
      device.createTexture({ size: [Math.ceil(w * share), Math.ceil(h * share)], format: HALF, usage });
    const [a, b] = [target(), target()];
    const paper = device.createTexture({ size: [w, h], format: FINE, usage });
    seen = {
      ...{ light: a, depth: b, page: groupOf(laid.page, a, b, lamps) },
      pick: groupOf(laid.pick, chosen, heads, bits, clocks, a, b),
      lines: groupOf(laid.lines, bits, a),
      ...{ paper, show: groupOf(laid.show, paper) },
    };
  };

  // ---- the numbers of a date ----
  const usual = Object.fromEntries(Object.entries(form.asks ?? {}).map(([n, a]) => [n, a.usual ?? 0]));
  const readers = Object.entries(record.numbers ?? {}).map(
    ([n, t]) => [n, reader(t as Track | Keys)] as const,
  );
  const place = record.regions[0]!.region.place as { radius: string };
  const radius = metres(place.radius);
  const tempo = form.tempo === undefined ? 1 : years(form.tempo) * SECONDS;

  /** The event as a form is told it. `pace` is in years a second, and `shutter` in seconds. */
  const nowAt = (when: Moment, pace: number, open: number): Now => {
    const half = (Math.abs(pace) * open) / 2;
    const { beat, stands } = beatOf(when, pace, tempo);
    return {
      ...{ in: 'solar-system', at: [0, 0, 0], across: AU, when, pace, beat, stands, shutter: half * 2 },
      covers: [later(when, -half), later(when, half)],
    };
  };

  const timed = device.features.has('timestamp-query');
  const names: string[] = [];
  const times = timed
    ? {
        set: device.createQuerySet({ type: 'timestamp', count: 32 }),
        solved: device.createBuffer({
          size: 256,
          usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC,
        }),
      }
    : undefined;
  const stamp = (name: string) => {
    if (!times) return {};
    const i = names.push(name) * 2 - 2;
    return {
      timestampWrites: { querySet: times.set, beginningOfPassWriteIndex: i, endOfPassWriteIndex: i + 1 },
    };
  };

  let was = '';
  const frame = (into: GPUTexture, when: Moment, look: Look, star: Star, pace = 0, open = 1 / 60) => {
    const now = nowAt(when, pace, open);
    const numbers = { ...usual, ...Object.fromEntries(readers.map(([n, r]) => [n, r(when)])) };
    const state = form.state!(now, { numbers, radius, record });
    const scale = AU / radius;
    const eye = look.eye.map((x) => x * scale);
    const f = unit(look.target.map((x, i) => x * scale - eye[i]!));
    const r = unit(cross(f, [0, 0, 1]));
    const u = cross(r, f);
    const ty = Math.tan((look.fov * Math.PI) / 360);
    const tx = (ty * W) / H;
    const c = warm(star.warmth);
    const y = 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
    const lit = c.map((x) => (x / y) * star.light * scale * scale);
    const far = Math.hypot(...eye);
    raw.set([pace, now.shutter, now.beat, now.stands]);
    // the eye opens as the view gets wider, because light falls off with the distance from the star
    const wide = Math.hypot(...look.eye) / 15;
    const open_ = 20 * Math.min(wide, 1) ** 0.8 * Math.max(wide, 1) ** 0.55;
    raw.set([2 * ty * far * radius, 1, (2 / (2 * ty * far)) * H, open_], 4);
    raw.set([...eye, (2 * ty) / H, ...f, radius, ...u, 0], 8);
    raw.set([0, 0, 0, star.radius / radius, ...f.map((x) => -x), 0, ...lit, 0], 20);
    raw.set([...r.map((x) => x * tx), W, ...u.map((x) => x * ty), H, ...f, H / 900], 32);
    gives.forEach(([n], i) => {
      const v = state[n]!;
      raw.set(typeof v === 'number' ? [v] : [...v], (NUMBERS + i) * 4);
    });
    device.queue.writeBuffer(uniform, 0, raw);
    device.queue.writeBuffer(clocks, 0, clocksAt(when, pace));
    // the tree starts with the tiles of the coarsest strokes
    const [across, along] = [Math.ceil(sheet[0] / 16), Math.ceil(sheet[1] / 4)];
    const first = new Uint32Array(across * along * 4);
    for (let i = 0; i < across * along; i++) first.set([0, i % across, Math.floor(i / across), 0], i * 4);
    device.queue.writeBuffer(tiles, 0, first);
    device.queue.writeBuffer(heads, 0, new Uint32Array([0, across * along, 0, 0, 0, 0, 0, 0]));

    names.length = 0;
    const e = device.createCommandEncoder();
    // the state of the disc is worked out again only when it has changed
    const is = [...raw.subarray(0, 4), ...raw.subarray(NUMBERS * 4)].join();
    if (is !== was) {
      was = is;
      for (const s of steps) {
        const p = e.beginComputePass(stamp(s.name));
        for (const k of s.rounds) {
          p.setPipeline(k.pipeline);
          k.groups.forEach((g, i) => void p.setBindGroup(i, g));
          p.dispatchWorkgroups(k.size[0]!, k.size[1], k.size[2]);
        }
        p.end();
      }
    }
    const paint = (
      name: string,
      views: GPUTexture[],
      p: GPURenderPipeline,
      g: GPUBindGroup,
      strokesToo = false,
    ) => {
      const q = e.beginRenderPass({
        ...stamp(name),
        colorAttachments: views.map((v) => ({
          ...{ view: v.createView(), loadOp: 'clear' as const, storeOp: 'store' as const },
        })),
      });
      const go = (pipeline: GPURenderPipeline, group: GPUBindGroup) => {
        q.setPipeline(pipeline);
        q.setBindGroup(0, group0);
        q.setBindGroup(1, group);
      };
      go(p, g);
      q.draw(3);
      if (strokesToo) {
        go(pipe.lines, seen.lines);
        q.drawIndirect(goes, 32);
      }
      q.end();
    };
    paint('gas', [seen.light, seen.depth], pipe.gas, groups.gas);
    const p = e.beginComputePass(stamp('strokes'));
    p.setBindGroup(0, group0);
    p.setBindGroup(1, groups.lamps);
    for (const k of [pipe.sparks, pipe.lamps]) {
      p.setPipeline(k);
      p.dispatchWorkgroups(1);
    }
    const next = () => {
      p.setPipeline(pipe.next);
      p.setBindGroup(1, groups.next);
      p.dispatchWorkgroups(1);
    };
    for (let k = 0; k < LEVELS; k++) {
      next();
      p.setPipeline(pipe.grow);
      p.setBindGroup(1, groups.tree);
      p.dispatchWorkgroupsIndirect(goes, 0);
    }
    next();
    p.setPipeline(pipe.pick);
    p.setBindGroup(1, seen.pick);
    p.dispatchWorkgroupsIndirect(goes, 16);
    next();
    p.end();
    paint('page', [seen.paper], pipe.page, seen.page, true);
    paint('show', [into], pipe.show, seen.show);
    if (times) e.resolveQuerySet(times.set, 0, names.length * 2, times.solved, 0);
    return e;
  };
  const read = async (b: GPUBuffer, size: number) => {
    const back = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const e = device.createCommandEncoder();
    e.copyBufferToBuffer(b, 0, back, 0, size);
    device.queue.submit([e.finish()]);
    await back.mapAsync(GPUMapMode.READ);
    const bytes = back.getMappedRange().slice(0);
    back.destroy();
    return bytes;
  };
  return {
    ...{ frame, resize, nowAt },
    seen: () => seen,
    /** How many tiles were looked at, how many were used, and how many strokes they gave. */
    counts: async () => [...new Uint32Array(await read(heads, 32))].slice(1, 4),
    /** Milliseconds for each pass of the last picture. */
    spent: async () => {
      if (!times) return {};
      const t = new BigInt64Array(await read(times.solved, 256));
      return Object.fromEntries(names.map((n, i) => [n, Number(t[i * 2 + 1]! - t[i * 2]!) / 1e6]));
    },
  };
}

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
    out.set([rest % 1, (((lives + Math.floor(rest)) % 65536) + 65536) % 65536, still, 0], i * 4);
  }
  return out;
};

const unit = (a: readonly number[]) => a.map((x) => x / Math.hypot(...a));
const cross = (a: readonly number[], b: readonly number[]) => [
  a[1]! * b[2]! - a[2]! * b[1]!,
  a[2]! * b[0]! - a[0]! * b[2]!,
  a[0]! * b[1]! - a[1]! * b[0]!,
];
/** The colour of something hot, white at the warmth of the Sun. */
const warm = (kelvin: number) =>
  [22950, 26560, 33000].map((x) => (Math.exp(x / 5772) - 1) / (Math.exp(x / kelvin) - 1));

/** The young Sun, so many million years after the first solids. */
export const youngSun = {
  light: {
    keys: [
      ['4568.12 Ma', 3.4],
      ['4567.42 Ma', 2.2],
      ['4566.42 Ma', 1.5],
      ['4563.42 Ma', 0.95],
    ],
  },
  warmth: {
    keys: [
      ['4568.12 Ma', 4050],
      ['4566.42 Ma', 4250],
      ['4563.42 Ma', 4350],
    ],
  },
  radius: {
    keys: [
      ['4568.12 Ma', 0.0165],
      ['4567.42 Ma', 0.0125],
      ['4566.42 Ma', 0.0103],
      ['4563.42 Ma', 0.0078],
    ],
  },
} as const satisfies { [n: string]: Keys };
const sun = Object.fromEntries(Object.entries(youngSun).map(([n, t]) => [n, reader(t)]));
export const starAt = (m: Moment): Star => ({
  light: sun.light!(m),
  warmth: sun.warmth!(m),
  radius: sun.radius!(m) * AU,
});
/** So many million years after the first solids. */
export const after = (million: number): Moment => moment(`${4568.42 - million} Ma`);
