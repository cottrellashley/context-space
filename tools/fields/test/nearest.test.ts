import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cellName, type Vec3 } from '@hkp/contract';
import { HOLE, MARGIN, nearestIn, STEPS, spotIn, WIDE } from '@hkp/data';
import { beforeAll, describe, expect, it } from 'vitest';
import { Before } from '../disk.ts';
import type { MadeUp } from '../made-up.ts';
import { MADE, type Net, readFieldFolders } from '../recipe.ts';
import { chance, edges, Lab, PART, ROUGH } from './lab.ts';

/** Lands with a number each, far apart so that a mean would be seen at once, and one island that is very small. */
const OWNERS = [3, 40, 500, 6000];
const ISLAND: Vec3 = [Math.cos(0.1) * Math.cos(0.2), Math.cos(0.1) * Math.sin(0.2), -Math.sin(0.1)];
const islandAt = (up: Vec3): boolean => Math.hypot(...up.map((v, k) => v - ISLAND[k]!)) < 0.002;
const ownerOf = (up: Vec3): number =>
  islandAt(up) ? 9000 : OWNERS[(up[1] + 0.1 * up[2] > 0.013 ? 1 : 0) + (up[2] > 0.0071 ? 2 : 0)]!;
const lands: MadeUp = { ...PART, of: ownerOf };
const said = { of: 'owner', mean: 'nearest', step: 1, off: 0 } as const;
const near = (r: () => number, wide: number, high: number): Vec3 => {
  const [a, b] = [(r() - 0.5) * wide, (r() - 0.5) * high];
  return [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
};

describe('numbers that have no mean', () => {
  const lab = new Lab();
  beforeAll(async () => {
    lab.add('globe', lands, said);
    await lab.build();
  }, 30_000);

  it('are never mixed, on any level or between two of them', async () => {
    const lines = lab.lines();
    const disk = new Before(lab.out, lines);
    const all = new Set(lines.flatMap((l) => [...disk.grid(l).bands[0]!]));
    for (const v of all) expect([HOLE, 9000, ...OWNERS]).toContain(v);
    const field = lab.open().get('globe')!;
    expect(field.about.mean).toBe('nearest');
    const r = chance(4);
    for (let k = 0; k < 2000; k++) {
      const { is } = (await field.value(near(r, 1.3, 0.9)))!;
      expect([9000, ...OWNERS]).toContain(is[0]);
    }
  });

  it('meet at every edge of a tile', () => {
    const all = edges(lab, lab.lines());
    expect([...all.values()].filter((v) => v.size > 1)).toEqual([]);
  });

  it('are off only where a tile leaves something out, and not where an edge lies a little beside', () => {
    const lines = lab.lines();
    const finest = Math.max(...lines.map((l) => l.cell.level));
    expect(finest).toBe(2);
    const wrong = lines.filter((l) => l.error > 0);
    // the island is smaller than the grain of the first level, and some tile has to say so
    for (const l of wrong) {
      const [i, j] = spotIn(l.cell, ISLAND);
      expect(i > 0 && j > 0 && i < STEPS && j < STEPS, cellName(l.cell)).toBe(true);
      expect(l.cell.level).toBeLessThan(finest);
    }
    expect(wrong.length).toBeGreaterThan(0);
    // every number of the source is one of the four round its place, or no further from the closest of them than was said
    const disk = new Before(lab.out, lines);
    const { width, height } = PART;
    for (let k = 0; k < width * height; k += 3) {
      const [a, b] = [(k % width) + 0.5 - width / 2, height / 2 - Math.floor(k / width) - 0.5].map(
        (v) => (v * Math.PI) / 180 / 8,
      ) as [number, number];
      const up: Vec3 = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
      for (const line of lines) {
        const [i, j] = spotIn(line.cell, up);
        if (line.cell.face || i < 0 || j < 0 || i > STEPS || j > STEPS) continue;
        const { bands, step } = disk.grid(line);
        const offs = [0, 1, 2, 3].map((c) =>
          Math.abs(
            nearestIn(bands[0]!, step, Math.floor(i) + (c & 1), Math.floor(j) + (c >> 1)) - ownerOf(up),
          ),
        );
        if (Math.min(...offs) > line.error) throw new Error(`${cellName(line.cell)} is off by ${offs}`);
      }
    }
  });

  it('have finer tiles along an edge, and none within a land', () => {
    const deep = lab.lines().filter((l) => l.cell.level === 2);
    expect(deep.length).toBeGreaterThan(0);
    const disk = new Before(lab.out, lab.lines());
    for (const l of deep) expect(new Set(disk.grid(l).bands[0]).size).toBeGreaterThan(1);
  });

  it('go over into the map under them in one place', async () => {
    const both = new Lab();
    both.add('globe', { ...ROUGH, of: () => 7 }, said);
    const part: MadeUp = { width: 200, height: 200, lon: [-10, 10], lat: [10, -10], of: () => 7000 };
    both.add('part', part, { ...said, over: 'globe', blend: '100 km' });
    await both.build();
    const disk = new Before(both.out, both.lines());
    const all = new Set(both.lines().flatMap((l) => [...disk.grid(l).bands[0]!]));
    all.delete(HOLE);
    expect([...all].sort()).toEqual([7, 7000]);
    expect((await both.open().get('globe')!.value([1, 0, 0]))!.is).toEqual([7000]);
  }, 30_000);

  it('have to fit into a graphics chip as they are', async () => {
    const far = new Lab();
    far.add(
      'globe',
      { width: 8, height: 4, of: (up) => (up[2] > 0 ? 10_000 : -10_000) },
      { ...said, step: 0.25 },
    );
    await expect(far.build()).rejects.toThrow('too far apart for a graphics chip');
  });
});

describe('a map that a program makes', () => {
  const program = 'tools/fields/made-up.ts';
  // two numbers for each place, which only make sense together
  const [width, height] = [360, 180];
  const net: Net = {
    ...{ file: 'pairs.raw', made: program, numbers: 'u8', width, height, bands: 2 },
    ...{ lon: [-180, 180], lat: [90, -90] },
  };
  const pairs = Uint8Array.from({ length: width * height * 2 }, (_, k) => {
    const x = k >> 1;
    const one = (((x % width) >> 3) * 7 + (Math.floor(x / width) >> 3) * 13) % 100;
    return k % 2 ? 200 - one : one;
  });
  const lab = new Lab();
  lab.add('globe', { width: 4, height: 2 }, { ...said, bands: ['one', 'other'], net });
  const folder = join(lab.root, 'cache', MADE);

  it('can be checked before the program has run, and says what to run when it is built', async () => {
    expect(readFieldFolders(lab.root)).toHaveLength(1);
    await expect(lab.build()).rejects.toThrow(`It is made by ${program}, so run that first`);
    lab.change('globe', { net: { ...net, made: 'tools/nothing.ts' } });
    expect(() => readFieldFolders(lab.root)).toThrow('There is no tools/nothing.ts');
    const { file: _, ...nameless } = net;
    lab.change('globe', { net: nameless });
    expect(() => readFieldFolders(lab.root)).toThrow('needs the name of its "file"');
    lab.change('globe', { net });
  });

  it('is built like any other, and the numbers of one place stay together', async () => {
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'pairs.raw'), pairs);
    await lab.build();
    const lines = lab.lines();
    const disk = new Before(lab.out, lines);
    for (const l of lines) {
      const [one, other] = disk.grid(l).bands as [Int32Array, Int32Array];
      for (let i = MARGIN; i < WIDE * WIDE; i += 7) expect(one[i]! + other[i]!).toBe(200);
    }
    // it is the same map when it is made elsewhere, and another one when other numbers come out
    const made = 'tools/fields/build.ts';
    lab.change('globe', { net: { ...net, made } });
    expect((await lab.build())[0]!.fresh).toBe(0);
    pairs[1000] = 99;
    rmSync(join(folder, 'pairs.raw'));
    writeFileSync(join(folder, 'pairs.raw'), pairs);
    expect((await lab.build())[0]!.fresh).toBeGreaterThan(0);
  }, 30_000);
});
