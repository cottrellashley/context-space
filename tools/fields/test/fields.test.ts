import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type Cell, cellAt, cellName, parentOf, upIn, type Vec3 } from '@hkp/contract';
import {
  endOf,
  type FieldLine,
  Fields,
  getWith,
  grainOf,
  HOLE,
  inOrder,
  MARGIN,
  readGrid,
  STEPS,
  spotIn,
  valueIn,
  WIDE,
  writeGrid,
} from '@hkp/data';
import { makeFieldDirectory } from '@hkp/data/make';
import { beforeAll, describe, expect, it } from 'vitest';
import { buildField, type Outcome, sweep } from '../build.ts';
import { Before } from '../disk.ts';
import { fileOf } from '../fetch.ts';
import { type MadeUp, madeUp, madeUpFolder } from '../made-up.ts';
import { type FieldRecipe, readFieldFolders, wrongIn } from '../recipe.ts';

const MOON = 1_737_400;
/** Numbers that look random and are the same every time. */
function chance(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return s / 4_294_967_296;
  };
}
const direction = (r: () => number): Vec3 => {
  const [z, a] = [r() * 2 - 1, r() * 2 * Math.PI];
  const flat = Math.sqrt(1 - z * z);
  return [flat * Math.cos(a), flat * Math.sin(a), z];
};

class Lab {
  readonly root = mkdtempSync(join(tmpdir(), 'fields-'));
  readonly out = join(this.root, 'out');
  add(id: string, made: MadeUp, more: Partial<FieldRecipe> = {}): void {
    madeUpFolder(this.root, id, made, more);
  }
  /** Changes a recipe, as somebody would who wants it finer. */
  change(id: string, more: Partial<FieldRecipe>): void {
    const file = join(this.root, id, 'field.json');
    writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), ...more }));
  }
  build(id = 'globe', workers = 4): Promise<readonly Outcome[]> {
    const all = readFieldFolders(this.root);
    const base = all.find((f) => f.id === id)!;
    const over = all.filter((f) => f.recipe.over === id);
    return buildField(base, over, {
      ...{ frames: 'content/frames', out: this.out, cache: join(this.root, 'cache'), workers },
    });
  }
  lines(id = 'globe'): readonly FieldLine[] {
    return Before.lines(this.out, id);
  }
  files(): Map<string, string> {
    const all = readdirSync(this.out, { recursive: true, encoding: 'utf8' }).filter((f) =>
      f.endsWith('.tiles'),
    );
    return new Map(all.map((f) => [f, readFileSync(join(this.out, f)).toString('base64')]));
  }
  open(count = { trips: 0 }): Fields {
    const get = getWith((f) => {
      count.trips++;
      return existsSync(join(this.out, f)) ? readFileSync(join(this.out, f)) : undefined;
    });
    return new Fields(JSON.parse(readFileSync(join(this.out, 'fields.json'), 'utf8')), get);
  }
}

/** Goes to numbers of the source, and holds every tile that lies over them against what the directory promises. */
function holdToPromise(
  lab: Lab,
  { width, height, lon = [-180, 180], lat = [90, -90], of = madeUp }: MadeUp,
  many: number,
) {
  const lines = lab.lines();
  const [disk, byName] = [new Before(lab.out, lines, 400), new Map(lines.map((l) => [cellName(l.cell), l]))];
  const finest = Math.max(...lines.map((l) => l.cell.level));
  const worst = new Map<string, number>();
  const broken: string[] = [];
  const r = chance(5);
  for (let k = 0; k < many; k++) {
    // more of them near the poles than elsewhere, because that is where it would go wrong
    const [x, y] = [Math.floor(r() * width), Math.floor(r() * height)];
    const a = ((lon[0] + ((x + 0.5) * (lon[1] - lon[0])) / width) * Math.PI) / 180;
    const b = ((lat[0] + ((y + 0.5) * (lat[1] - lat[0])) / height) * Math.PI) / 180;
    const up: Vec3 = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
    const is = Math.round(of(up) * 2) / 2;
    for (let c = cellAt(up, finest); ; c = parentOf(c)) {
      const line = byName.get(cellName(c));
      if (line) {
        const { step, bands } = disk.grid(line);
        const off = Math.abs(valueIn(bands[0]!, step, ...spot(line.cell, up)) - is);
        worst.set(cellName(c), Math.max(worst.get(cellName(c)) ?? 0, off));
        if (off > line.error) broken.push(`${cellName(c)} is ${off} off and promises ${line.error}`);
        if (is < line.least || is > line.most) broken.push(`${cellName(c)}: ${is}`);
      }
      if (!c.level) break;
    }
  }
  return { broken, worst, lines, finest };
}
/** Where a direction lies in a cell, held against the way back. */
const spot = (c: Cell, up: Vec3): readonly [number, number] => {
  const [i, j] = spotIn(c, up);
  const back = upIn(c, i / STEPS, j / STEPS);
  if (Math.hypot(...back.map((v, d) => v - up[d]!)) > 1e-9) throw new Error('It is somewhere else');
  return [i, j];
};

/** Every number that lies on the edge of a tile, by where it is, with all that is said there on the same level. */
function edges(lab: Lab, lines: readonly FieldLine[]): Map<string, Set<number>> {
  const disk = new Before(lab.out, lines);
  const all = new Map<string, Set<number>>();
  for (const l of lines) {
    const { bands, step } = disk.grid(l);
    for (let k = 0; k <= STEPS; k++) {
      for (const [i, j] of [
        [k, 0],
        [k, STEPS],
        [0, k],
        [STEPS, k],
      ] as const) {
        const at = `${l.cell.level} ${upIn(l.cell, i / STEPS, j / STEPS).join(' ')}`;
        if (!all.has(at)) all.set(at, new Set());
        all.get(at)!.add(bands[0]![(j + MARGIN) * WIDE + i + MARGIN]! * step);
      }
    }
  }
  return all;
}

describe('a globe that was made up, so that the truth is known', () => {
  const made: MadeUp = { width: 2880, height: 1440 };
  const lab = new Lab();
  beforeAll(async () => {
    lab.add('globe', made);
    await lab.build();
  }, 60_000);

  it('has no tile that is further off than it says, and says so closely', () => {
    const { broken, worst, lines } = holdToPromise(lab, made, 60_000);
    expect(broken.slice(0, 5)).toEqual([]);
    // what is promised is not so careful that it says nothing: over the first tiles there are enough numbers to see that
    for (const l of lines.filter((o) => o.cell.level === 0)) {
      expect(worst.get(cellName(l.cell))! / l.error).toBeGreaterThan(0.25);
    }
  }, 30_000);

  it('has the same numbers on both sides of every edge, also where the sides of the cube meet', () => {
    const all = edges(lab, lab.lines());
    expect([...all.values()].filter((v) => v.size > 1)).toEqual([]);
    expect(all.size).toBeGreaterThan(10_000);
  });

  it('makes no finer tiles where there is nothing more to say', async () => {
    const lines = lab.lines();
    expect(lines.length).toBeLessThan(126);
    // and wherever there is none, the coarser one is as good as the finest would be
    const field = lab.open().get('globe')!;
    const r = chance(9);
    let few = 0;
    for (let k = 0; k < 3000; k++) {
      const up = direction(r);
      const { is, line } = (await field.value(up))!;
      if (line.cell.level === 2) continue;
      few++;
      // half a step of rounding in the source, its own error, and what the net leaves out
      expect(Math.abs(is[0]! - madeUp(up))).toBeLessThan(line.error + 3);
    }
    expect(few).toBeGreaterThan(300);
  }, 30_000);

  it('gives a grain and a step for each scale', async () => {
    const field = lab.open().get('globe')!;
    expect(field.grain(0)).toBeCloseTo((1.6 * MOON) / 256);
    expect(field.levelFor(3000)).toBe(2);
    const disk = new Before(lab.out, lab.lines());
    const steps = [0, 1, 2].map((level) => disk.grid(lab.lines().find((l) => l.cell.level === level)!).step);
    expect(steps).toEqual([64, 32, 16]);
    for (const [level, step] of steps.entries()) expect(step).toBeLessThanOrEqual(grainOf(level, MOON) / 128);
  });

  it('knows its poles and has no seam where the file begins and ends', async () => {
    const field = lab.open().get('globe')!;
    for (const up of [
      [0, 0, 1],
      [0, 0, -1],
      [-1, 1e-7, 0.001],
      [-1, -1e-7, 0.001],
    ] as const) {
      const { is, line } = (await field.value(up))!;
      expect(Math.abs(is[0]! - madeUp(up))).toBeLessThan(line.error + 3);
    }
  });

  it('is there in four trips, and the next tile in one', async () => {
    const count = { trips: 1 };
    const field = lab.open(count).get('globe')!;
    const tile = (await field.tile({ face: 2, level: 2, x: 1, y: 1 }))!;
    expect(count.trips).toBeLessThanOrEqual(4);
    expect(tile.bands[0]).toHaveLength(WIDE * WIDE);
    count.trips = 0;
    await field.tile({ face: 4, level: 1, x: 1, y: 1 });
    expect(count.trips).toBe(1);
  });

  it('comes out the same with one worker as with four', async () => {
    const one = new Lab();
    // a piece of the globe with four levels, because three are built without help
    const part: MadeUp = { width: 900, height: 600, lon: [80, 170], lat: [60, 0] };
    one.add('globe', part);
    await one.build('globe', 1);
    const four = new Lab();
    four.add('globe', part);
    await four.build('globe', 4);
    expect(four.files()).toEqual(one.files());
  }, 60_000);
});

describe('going on later', () => {
  it('adds finer levels and leaves every file as it was', async () => {
    const made: MadeUp = { width: 2880, height: 1440 };
    const lab = new Lab();
    lab.add('globe', made, { grain: '12 km' });
    const [first] = await lab.build();
    expect(first!.layer.finest).toBe(0);
    const before = lab.files();
    const promised = new Map(lab.lines().map((l) => [cellName(l.cell), l]));
    const coarse = (await lab.open().get('globe')!.tile({ face: 1, level: 0, x: 0, y: 0 }))!;

    // nothing is done twice
    expect((await lab.build())[0]!.fresh).toBe(0);

    lab.change('globe', { grain: '3 km' });
    const [second] = await lab.build();
    expect(second!.layer.finest).toBe(2);
    expect(second!.fresh).toBeGreaterThan(50);
    const after = lab.files();
    for (const [name, bytes] of before) expect(after.get(name) === bytes, name).toBe(true);
    for (const l of lab.lines()) {
      const old = promised.get(cellName(l.cell));
      if (old) expect(l).toEqual(old);
    }
    expect(sweep(lab.out)).toBeGreaterThan(0);
    expect(lab.files()).toEqual(after);
    // whoever has a coarse tile can go on with it, and every finer one names what to show until it comes
    const field = lab.open().get('globe')!;
    expect(field.stands(coarse)).toBe(true);
    const names = new Set(lab.lines().map((l) => cellName(l.cell)));
    for (const l of lab.lines()) {
      const { until } = field.cost(l);
      if (l.cell.level) expect(names).toContain(until);
      else expect(until).toBeUndefined();
    }
    expect(holdToPromise(lab, made, 20_000).broken).toEqual([]);
    expect([...edges(lab, lab.lines()).values()].filter((v) => v.size > 1)).toEqual([]);
  }, 90_000);

  it('lays a finer map of one part over a map of the whole, without a step at its edge', async () => {
    const lab = new Lab();
    const made: MadeUp = { width: 1440, height: 720 };
    lab.add('globe', made);
    await lab.build();
    const before = lab.files();
    // the finer map knows two hills that the first one has never seen, and lies 40 m higher everywhere
    const bump = (up: Vec3, lon: number): number => {
      const a = (lon * Math.PI) / 180;
      return 500 * Math.exp(-((up[0] - Math.cos(a)) ** 2 + (up[1] - Math.sin(a)) ** 2 + up[2] ** 2) / 0.0004);
    };
    const hill = (up: Vec3): number => madeUp(up) + 40 + bump(up, 45) + bump(up, 40.3);
    // one stands in the middle, and one on the edge of the finer map, which would cut it in two
    const part: MadeUp = { width: 700, height: 700, lon: [40, 50], lat: [5, -5], of: hill };
    // its source is less sure than that of the first map, which must not tear the two apart
    lab.add('hill', part, { over: 'globe', blend: '20 km', off: 4 });
    const [, over] = await lab.build();
    expect(over!.layer.finest).toBe(5);
    expect(over!.fresh).toBeGreaterThan(10);
    const after = lab.files();
    for (const [name, bytes] of before) expect(after.get(name) === bytes, name).toBe(true);

    const field = lab.open().get('globe')!;
    const names = new Set(lab.lines().map((l) => cellName(l.cell)));
    for (const l of lab.lines()) if (l.cell.level) expect(names).toContain(field.cost(l).until);
    const top = (await field.value([Math.SQRT1_2, Math.SQRT1_2, 0]))!;
    expect(Math.abs(top.is[0]! - hill([Math.SQRT1_2, Math.SQRT1_2, 0]))).toBeLessThan(8);
    expect(field.about.layers[top.line.layer]!.id).toBe('hill');
    // the coarse tile is as it was, and now says that it is further off than was known
    expect(Math.max(...lab.lines().flatMap((l) => (l.layer ? [] : [l.error])))).toBeGreaterThan(400);
    expect([...edges(lab, lab.lines()).values()].filter((v) => v.size > 1)).toEqual([]);

    // along a line from well outside into the middle, no step is larger than the ground itself makes
    const along: number[] = [];
    for (let k = 0; k <= 1500; k++) {
      const a = ((37 + (k / 1500) * 8) * Math.PI) / 180;
      along.push((await field.value([Math.cos(a), Math.sin(a), 0]))!.is[0]!);
    }
    const steps = along.slice(1).map((v, i) => Math.abs(v - along[i]!));
    // one step here is 160 m on the ground, and the 40 m are spread over 20 km
    expect(Math.max(...steps)).toBeLessThan(12);
  }, 90_000);

  it('makes the map of a part anew when the one under it gets finer, and says that its old tiles are over', async () => {
    const lab = new Lab();
    lab.add('globe', { width: 1440, height: 720 }, { grain: '12 km' });
    const part: MadeUp = { width: 300, height: 300, lon: [40, 60], lat: [10, -10] };
    lab.add('part', part, { over: 'globe', blend: '50 km', grain: '3 km' });
    await lab.build('globe', 1);
    const cell = cellAt([Math.cos(0.87), Math.sin(0.87), 0], 2);
    const [coarse, fine] = [{ ...cell, level: 0, x: 0, y: 0 }, cell];
    const field = lab.open().get('globe')!;
    const tiles = [(await field.tile(coarse))!, (await field.tile(fine))!];
    expect(tiles.map((t) => t.layer)).toEqual([0, 1]);
    lab.change('globe', { grain: '8 km' });
    const [below, above] = await lab.build('globe', 1);
    expect([below!.layer.finest, above!.layer.finest]).toEqual([1, 2]);
    // they go over into each other at the edge, so the one follows from the other
    const now = lab.open().get('globe')!;
    expect(tiles.map((t) => now.stands(t))).toEqual([true, false]);
  }, 30_000);

  it('goes on reading when a newer build takes the place of an old one', async () => {
    const lab = new Lab();
    lab.add('globe', { width: 720, height: 360 });
    await lab.build('globe', 1);
    const fields = lab.open();
    const other = new Lab();
    other.add('globe', { width: 720, height: 360, of: (up) => madeUp(up) + 100 });
    await other.build('globe', 1);
    const cell = { face: 0, level: 0, x: 0, y: 0 };
    const field = fields.get('globe')!;
    const old = (await field.tile(cell))!;
    expect(field.stands(old)).toBe(true);
    let told = 0;
    fields.renewed = () => {
      told++;
      // before any new tile is there, the old one is known to be old
      expect(field.stands(old)).toBe(false);
    };
    cpSync(other.out, lab.out, { recursive: true });
    sweep(lab.out);
    // the page that names the old file is still in memory, and the file is not there any more
    const both = await Promise.all([field.tile(cell), field.tile({ ...cell, face: 1 })]);
    expect(both[0]!.bands[0]![5000]! - old.bands[0]![5000]!).toBeGreaterThan(30);
    expect(both.every((t) => field.stands(t!))).toBe(true);
    expect(told).toBe(1);
  }, 30_000);
});

describe('what was not measured', () => {
  it('stays a hole, and is not a height of zero', async () => {
    const lab = new Lab();
    const made: MadeUp = { width: 1440, height: 720, none: ([, , z]) => z > 0.9 };
    lab.add('globe', made);
    await lab.build('globe', 1);
    const field = lab.open().get('globe')!;
    expect((await field.value([0, 0, 1]))!.is[0]).toBeNaN();
    const edge = (await field.value([Math.sqrt(1 - 0.85 ** 2), 0, 0.85]))!;
    expect(Math.abs(edge.is[0]! - madeUp([Math.sqrt(1 - 0.85 ** 2), 0, 0.85]))).toBeLessThan(
      edge.line.error + 3,
    );
    expect(lab.lines().every((l) => Number.isFinite(l.error))).toBe(true);
    // as fine as it can be right up to the hole
    const [, face] = [0, 2];
    expect(lab.lines().filter((l) => l.cell.face === face && l.cell.level === 1)).toHaveLength(4);
  }, 30_000);
});

describe('pictures', () => {
  it('mix light, and not the numbers that stand for it', async () => {
    const lab = new Lab();
    lab.add('globe', { width: 2, height: 2 });
    // rows of black and white, much finer than the first level
    const [width, height] = [1440, 720];
    const bytes = new Uint8Array(width * height * 3);
    for (let i = 0; i < bytes.length; i += 3) {
      const white = Math.floor(i / 3 / width) % 2 === 1;
      bytes.set(white ? [255, 255, 128] : [0, 255, 128], i);
    }
    writeFileSync(join(lab.root, 'globe', 'numbers.raw'), bytes);
    lab.change('globe', {
      ...{
        of: 'colour',
        bands: ['red', 'green', 'blue'],
        step: 1 / 255,
        off: 0,
        mean: 'light',
        grain: '20 km',
      },
      net: { file: 'numbers.raw', numbers: 'u8', width, height, bands: 3, lon: [-180, 180], lat: [90, -90] },
    });
    await lab.build('globe', 1);
    const { is } = (await lab.open().get('globe')!.value([1, 0, 0]))!;
    // half the light is 188 of 255 to the eye, and not 128
    expect(is[0]! * 255).toBeCloseTo(188, 0);
    expect(is[1]! * 255).toBeCloseTo(255, 1);
    expect(is[2]! * 255).toBeCloseTo(128, 0);
  }, 30_000);
});

describe('a source that has to be fetched', () => {
  it('goes on from where it was when the line breaks, and is not believed without its hash', async () => {
    const bytes = Buffer.from(Array.from({ length: 300_000 }, (_, i) => (i * i) % 251));
    const asked: (string | undefined)[] = [];
    const server = createServer((ask, answer) => {
      asked.push(ask.headers.range);
      const from = Number(/\d+/.exec(ask.headers.range ?? '0')![0]);
      answer.writeHead(from ? 206 : 200, { 'Content-Length': bytes.length - from });
      // it hangs up twice on the way
      if (asked.length > 2) answer.end(bytes.subarray(from));
      else answer.write(bytes.subarray(from, from + 100_000), () => setTimeout(() => answer.destroy(), 50));
    }).listen(0);
    await new Promise((ok) => server.once('listening', ok));
    const cache = mkdtempSync(join(tmpdir(), 'fetch-'));
    const url = `http://localhost:${(server.address() as AddressInfo).port}/numbers.raw`;
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    const net = { fetch: url, sha256, numbers: 'u8', width: 2, height: 2, lon: [0, 1], lat: [1, 0] } as const;
    const { file } = await fileOf(net, '', cache, { wait: 1 });
    expect(readFileSync(file).equals(bytes)).toBe(true);
    expect(asked).toHaveLength(3);
    expect(asked[2]).toMatch(/^bytes=[1-9]\d+-$/);
    const other = { ...net, sha256: sha256.replace(/^../, '00') };
    await expect(fileOf(other, '', cache, { wait: 1 })).rejects.toThrow(/not the file/);
    server.close();
    server.closeAllConnections();
  });
});

describe('the parts', () => {
  it('pack a tile and lose nothing', () => {
    const r = chance(3);
    const list = Int32Array.from({ length: WIDE * WIDE }, (_, i) => {
      if (i % 977 === 0) return HOLE;
      return i < 9000 ? Math.floor(r() * 2 ** 30) - 2 ** 29 : Math.floor(Math.sin(i / 300) * 5000);
    });
    const grid = {
      cell: { face: 3, level: 9, x: 500, y: 2 },
      step: 0.25,
      bands: [list, list.map((v) => v && 7)],
    };
    expect(readGrid(writeGrid(grid))).toEqual(grid);
  });

  it('find any tile among very many in a page or two', async () => {
    // a globe with every tile down to level 5, and one part that goes down to level 12
    const lines: FieldLine[] = [];
    const add = (cell: Cell): void => {
      const n = lines.length;
      lines.push({
        ...{ cell, error: 1 / cell.level, least: -n, most: n, layer: 0, room: 1 },
        part: [`a/${n >> 4}.0123456789abcdef.tiles`, n % 16, 1, n],
      });
    };
    for (let face = 0; face < 6; face++) {
      for (let level = 0; level <= 5; level++) {
        for (let x = 0; x < 2 ** level; x++) for (let y = 0; y < 2 ** level; y++) add({ face, level, x, y });
      }
    }
    for (let level = 6; level <= 12; level++) {
      const wide = Math.min(48, 2 ** (level - 5));
      const at = 7 * 2 ** (level - 5);
      for (let x = 0; x < wide; x++)
        for (let y = 0; y < wide; y++) add({ face: 1, level, x: at + x, y: at + y });
    }
    const files = new Map<string, Uint8Array>();
    let trips = 0;
    const root = await makeFieldDirectory(lines, (bytes) => {
      files.set(`d${files.size}`, bytes);
      return `d${files.size - 1}`;
    });
    const about = { ...{ radius: MOON, bands: ['height'], layers: [] }, root };
    const get = getWith((f) => {
      trips++;
      return files.get(f);
    });
    const fields = new Fields({ format: 'fields@1', fields: { a: about } } as never, get);
    const byName = new Map(lines.map((l) => [cellName(l.cell), l]));
    const r = chance(8);
    for (let k = 0; k < 2000; k++) {
      const deep =
        k % 2 ? ([1, 7 + r(), 7 + r()] as const) : ([Math.floor(r() * 6), r() * 32, r() * 32] as const);
      const level = Math.floor(r() * 14);
      const n = 2 ** (level - 5);
      const cell = { face: deep[0], level, x: Math.floor(deep[1] * n), y: Math.floor(deep[2] * n) };
      let best = cell;
      while (!byName.has(cellName(best))) best = parentOf(best);
      expect((await fields.get('a')!.line(cell))?.part[3]).toBe(byName.get(cellName(best))!.part[3]);
    }
    trips = 0;
    await new Fields(fields.file, get).get('a')!.line({ face: 1, level: 12, x: 7 * 128 + 5, y: 7 * 128 + 5 });
    expect(trips).toBe(2);
    // the first page is small enough to come at once
    expect(root[2]).toBeLessThan(40_000);
    expect(endOf(files.get(root[0])!)[0]).toBe(root[3]);
    // a cell comes before all that it holds
    const sorted = lines.map((l) => l.cell).sort(inOrder);
    expect(cellName(sorted[0]!)).toBe('0/0/0/0');
    expect(sorted.findIndex((c) => c.face === 1)).toBe(1365);
  }, 30_000);

  it('say in plain words what is wrong with a recipe', () => {
    const lab = new Lab();
    lab.add('globe', { width: 4, height: 2 });
    const [{ recipe }] = readFieldFolders(lab.root) as unknown as [{ recipe: FieldRecipe }];
    expect(wrongIn(recipe)).toEqual([]);
    expect(wrongIn({ ...recipe, of: 'colour', colour: 1 } as never)).toEqual([
      'Nothing reads "colour"',
      'It needs "step": the smallest difference that is worth keeping',
    ]);
    expect(wrongIn({ ...recipe, over: 'x', net: { ...recipe.net, numbers: 'jpg' } } as never)).toEqual([
      'What makes another field finer needs "blend", such as "5 km"',
      '"numbers" is one of i8, u8, i16, u16, i32, u32, f32, f64',
    ]);
  });
});
