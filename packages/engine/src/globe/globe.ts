import { type Ground, type MapsAt, TILE_STEPS } from '@hkp/contract';
import {
  compiled,
  DEPTH,
  type For,
  LAYERS,
  type Making,
  type PartOnChip,
  RAW,
  SHADES,
} from '../draw/part.ts';
import { Shelf } from '../draw/shelf.ts';
import type { Structs } from '../draw/struct.ts';
import { groundOf, type Stream, streamsOf, structsOf, TILES_FROM } from '../draw/words.ts';
import { clamp } from '../maths.ts';
import { EACH, MIDDLE, type Patch } from './patch.ts';
import { cellsIn, FIRST, type Found, grainOf, Lay, type Range } from './seen.ts';
import { type Held, placeOf, type Tiles } from './tiles.ts';

/** How many squares the net of a cell is wide, as in `ground.wgsl`. */
const NET = 64;
/** For each map there are so many looks: four grains of one date, and then four of the next. */
const GRAINS = 4;
const LOOKS = 2 * GRAINS;
/** So long ago that it does not matter how long. */
const EVER = 1e10;

/**
 * Nets for the cells of a globe. All have the same corners, and a coarser one passes over most of them. It is for a globe
 * that is so small on the screen that even its largest cells are.
 */
const PASSED = [1, 4, 16] as const;
interface Net {
  readonly index: GPUBuffer;
  readonly count: number;
}
const nets = new WeakMap<GPUDevice, readonly Net[]>();
const netsOf = (device: GPUDevice): readonly Net[] => {
  const known = nets.get(device);
  if (known) return known;
  const made = PASSED.map((by) => {
    const along = [-1, ...Array.from({ length: NET / by + 1 }, (_, i) => i * by), NET + 1];
    const at = (i: number, j: number): number => (along[j]! + 1) * (NET + 3) + along[i]! + 1;
    const faces: number[] = [];
    for (let j = 0; j + 1 < along.length; j++)
      for (let i = 0; i + 1 < along.length; i++) {
        const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
        faces.push(a, b, c, a, c, d);
      }
    const index = device.createBuffer({
      ...{ size: faces.length * 2, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST },
    });
    device.queue.writeBuffer(index, 0, Uint16Array.from(faces));
    return { index, count: faces.length };
  });
  nets.set(device, made);
  return made;
};

/** The ground of a globe, for all globes that have the same form. */
export const groundOnChip = async (making: Making, part: Ground): Promise<PartOnChip> => {
  const { tray, form, lists } = making;
  const { device, atlas } = tray;
  const streams = streamsOf(form);
  const visibility = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;
  const own = device.createBindGroupLayout({
    entries: [
      { binding: 0, visibility, buffer: { type: 'read-only-storage' } },
      { binding: 1, visibility, buffer: { type: 'read-only-storage' } },
      { binding: 2, visibility, sampler: { type: 'non-filtering' } },
      ...streams.map((_, i) => ({
        ...{ binding: TILES_FROM + i, visibility },
        texture: { sampleType: 'sint' as const, viewDimension: '2d-array' as const },
      })),
      ...lists.map((_, i) => ({
        ...{ binding: TILES_FROM + streams.length + i, visibility },
        buffer: { type: 'read-only-storage' as const },
      })),
    ],
  });
  const layout = device.createPipelineLayout({ bindGroupLayouts: [tray.room, tray.thing, own] });
  const primitive: GPUPrimitiveState = { topology: 'triangle-list', cullMode: 'back' };
  const depthStencil: GPUDepthStencilState = {
    ...{ format: DEPTH, depthWriteEnabled: true, depthCompare: 'greater' },
  };
  const module = await compiled(device, groundOf(form, part.shader, 0));
  const to = (entryPoint: string, formats: readonly GPUTextureFormat[]) =>
    device.createRenderPipelineAsync({
      ...{ layout, primitive, depthStencil },
      vertex: { module, entryPoint: 'ground_corner' },
      fragment: { module, entryPoint, targets: formats.map((format) => ({ format })) },
    });
  const shade = async (which: number) =>
    device.createRenderPipelineAsync({
      ...{ layout, primitive, depthStencil: { ...depthStencil, format: SHADES } },
      vertex: {
        module: await compiled(device, groundOf(form, part.shader, which)),
        entryPoint: 'ground_shade',
      },
    });
  const [screen, plate, lamp, above] = await Promise.all([
    ...[to('ground_seen', LAYERS), to('ground_kept', RAW)],
    ...[shade(0), shade(1)],
  ]);
  const pipes: Partial<Record<For, GPURenderPipeline>> = { screen, plate, lamp, above } as never;

  const structs = structsOf(form);
  const cells = new Shelf(device, structs.get('Patch').size);
  const looks = new Shelf(device, structs.get('Look').size);
  const write = writer(structs, cells, looks, streams);
  const tiles = streams.map(({ bands }) => atlas.tiles(bands));
  const plain = device.createSampler();
  const follows = part.follows && streams.findIndex((s) => s.of === form.maps?.[part.follows![0]]?.of);
  let set: GPUBindGroup | undefined;
  let key = '';
  return {
    bytes: 0,
    begin: () => {
      cells.clear();
      looks.clear();
    },
    see: ({ thing: { globe }, room, pose, sight, pixel }) => {
      if (!globe) throw new Error(`${form.id} draws the ground of a globe, and nobody said of which.`);
      const { id, radii, when } = globe;
      const flat = room.globe && room.in === id ? room.flat : 0;
      const lay = new Lay({ room, flat, radius: radii[0], globe: { ...pose, by: 1 / room.pose.by } });
      const at = streams.map(({ of }) => atlas.maps.at(id, of, when));
      const high = follows === undefined ? undefined : at[follows];
      const between =
        high &&
        ((patch: Patch): Range | undefined => {
          const all = high.maps.map((m) => m && tiles[follows!]!.range(m, patch));
          if (all.some((r) => !r)) return undefined;
          const { usual } = form.maps![part.follows![0]]!;
          const ends = [...all.flatMap((r) => [...r!]), usual as number];
          const more = part.follows![1];
          return [Math.min(...ends) - more, Math.max(...ends) + more];
        });
      const found = cellsIn(lay, sight, pixel, atlas.tops(radii), part.between, between);
      if (!found.length) return undefined;
      const first = cells.add(found.length);
      const dates = streams.map((_, i) => ({ at: at[i], tiles: tiles[i]! }));
      for (const [i, f] of found.entries())
        write(first + i, f, lay, (radii[0] / radii[1]) ** 2, dates, sight.shape);
      // cells are only ever small on the screen when they are the largest that there are
      const step = Math.min(...found.map((f) => f.step));
      const small = Math.log2(step / grainOf(FIRST, radii[0]));
      return { first, count: found.length, net: small < 1.5 ? 0 : small < 3.5 ? 1 : 2 };
    },
    send: () => {
      const [a, b] = [cells.send(), looks.send()];
      const now = [...tiles.map((t) => t.version), a.size, b.size].join();
      if (set && key === now) return;
      key = now;
      const views = tiles.map((t) => t.texture.createView({ dimension: '2d-array' }));
      set = device.createBindGroup({
        layout: own,
        entries: [{ buffer: a }, { buffer: b }, plain, ...views, ...lists.map((buffer) => ({ buffer }))].map(
          (resource, binding) => ({ binding, resource }),
        ),
      });
    },
    draw: (pass, kind, seen) => {
      const pipe = pipes[kind];
      if (!pipe || !seen) return;
      const net = netsOf(device)[seen.net]!;
      pass.setPipeline(pipe);
      pass.setBindGroup(2, set!);
      pass.setIndexBuffer(net.index, 'uint16');
      pass.drawIndexed(net.count, seen.count, 0, 0, seen.first);
    },
  };
};

/** The map of each kind at the date, and where its tiles are. */
interface Dated {
  readonly at: MapsAt | undefined;
  readonly tiles: Tiles;
}
const KINDS = { nearest: 1, light: 2 } as const;

/**
 * Writes down cells and looks. It does so for some hundred cells in every picture, so it asks only once where each number
 * goes.
 */
const writer = (structs: Structs, cells: Shelf, looks: Shelf, streams: readonly Stream[]) => {
  const where = (name: string, field: string): number => structs.get(name).fields.get(field)!.at / 4;
  const own = (field: string): number => where('Patch', field);
  const c = {
    ...{
      middle: own('middle'),
      grain: own('grain'),
      metres: own('metres'),
      fold: own('fold'),
      at: own('at'),
    },
    ...{ flat: own('flat_'), page: own('page'), wide: own('wide'), true: own('true_'), round: own('round_') },
    ...{ looks: own('looks'), dates: own('dates') },
  };
  const the = (field: string): number => where('Look', field);
  const l = {
    ...{ whole: the('whole'), part: the('part'), scale: the('scale'), step: the('step') },
    ...{ layer: the('layer'), fresh: the('fresh'), middle: the('middle') },
  };
  const spot = new Float64Array(3);

  /** The numbers of `cell` lie in the tile of a cell that holds it, or in none. */
  const look = (n: number, held: Held | undefined, { cell }: Patch, tiles: Tiles, kind: number): void => {
    const o = n * looks.size;
    const { reals, wholes } = looks;
    if (!held) {
      reals.fill(0, o, o + looks.size);
      wholes[o + l.layer] = -1;
      return;
    }
    const on = held.patch.cell;
    const more = 2 ** (cell.level - on.level);
    const [x, y] = [
      ((cell.x - on.x * more) / more) * TILE_STEPS,
      ((cell.y - on.y * more) / more) * TILE_STEPS,
    ];
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const place = placeOf(held, tiles.bands);
    wholes[o + l.whole] = place.x + 1 + i;
    wholes[o + l.whole + 1] = place.y + 1 + j;
    reals[o + l.part] = x - i;
    reals[o + l.part + 1] = y - j;
    reals[o + l.scale] = TILE_STEPS / more;
    reals[o + l.step] = held.step;
    wholes[o + l.layer] = place.layer | (kind << 16);
    reals[o + l.fresh] = tiles.fresh(held);
    for (let b = 0; b < 4; b++) reals[o + l.middle + b] = held.middle[b] ?? 0;
  };

  return (
    ...[n, { patch, step }, lay, round, dates, shape]: [
      ...[number, Found, Lay, number, readonly Dated[]],
      boolean | undefined,
    ]
  ): void => {
    const first = looks.add(streams.length * LOOKS);
    const grain = grainOf(patch.cell.level, lay.lies.radius);
    // the finest grain that is ever read here, by the same rule as `grain_of` in the shader. None finer is asked for
    const reads = shape ? (Math.max(step, grain) * TILE_STEPS) / NET : step;
    const finest = clamp(Math.ceil(Math.log2(reads / grain) - 0.5), 0, GRAINS - 1);
    // the cell, and the three that hold it one inside the other
    const overs = [patch];
    for (let g = 1; g < GRAINS; g++) overs.push(overs[g - 1]!.over ?? overs[g - 1]!);
    let missed = false;
    for (const [i, { at, tiles }] of dates.entries())
      for (let date = 0; date < 2; date++) {
        // the next map only counts once the date has left the one before
        const map = date && at?.maps[0] && !at.share ? undefined : at?.maps[date];
        const kind = map?.mean ? KINDS[map.mean] : 0;
        const before = tiles.missed;
        let held: Held | undefined;
        for (let g = GRAINS - 1; g >= 0; g--) {
          if (map && g >= finest) held = tiles.best(map, overs[g]!);
          look(first + i * LOOKS + date * GRAINS + g, held, patch, tiles, kind);
        }
        missed ||= tiles.missed > before;
      }

    const o = n * cells.size;
    const { reals, wholes } = cells;
    // both cubics lie at the very beginning, one after the other
    reals.set(patch.cubic, o);
    for (let k = 0; k < 3; k++) {
      const v = patch.spots[MIDDLE * EACH + 3 + k]!;
      reals[o + c.middle + k] = v;
      reals[o + c.metres + k] = v - Math.floor(v / ROUND) * ROUND;
    }
    reals[o + c.grain] = grain;
    // as deep as two cells may differ where they meet: a pixel or two, and more while one of them waits for its numbers
    reals[o + c.fold] = 2 * step + grain * (missed ? 32 : 1);
    lay.ball(patch, MIDDLE, spot);
    reals.set(spot, o + c.at);
    lay.page(patch, MIDDLE, spot);
    reals[o + c.page] = spot[0]!;
    reals[o + c.page + 1] = spot[1]!;
    reals[o + c.flat] = lay.lies.flat;
    reals[o + c.wide] = lay.wide;
    reals[o + c.true] = lay.true_;
    reals[o + c.round] = round;
    wholes[o + c.looks] = first;
    for (const [i, { at }] of dates.entries()) {
      reals[o + c.dates + i * 4] = at?.share ?? 0;
      reals[o + c.dates + i * 4 + 1] = Math.min(at?.left ?? 0, EVER);
      const alone = at && !at.maps[0];
      reals[o + c.dates + i * 4 + 2] = alone ? EVER : Math.min(at?.passed ?? 0, EVER);
      reals[o + c.dates + i * 4 + 3] = alone ? 1 : 0;
    }
  };
};
/** The grain of a stone is told in metres from the middle of the globe, less whole rounds of so many. */
const ROUND = 8192;
