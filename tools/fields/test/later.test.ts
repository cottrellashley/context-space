import { cpSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { cellName } from '@hkp/contract';
import { describe, expect, it } from 'vitest';
import { sweep } from '../build.ts';
import { type MadeUp, madeUp } from '../made-up.ts';
import { edges, holdToPromise, Lab, PART } from './lab.ts';

describe('going on later', () => {
  it('adds finer levels and leaves every file as it was', async () => {
    const lab = new Lab();
    lab.add('globe', PART, { grain: '12 km' });
    const [first] = await lab.build();
    expect(first!.layer.finest).toBe(0);
    const before = lab.files();
    const promised = new Map(lab.lines().map((l) => [cellName(l.cell), l]));
    const coarse = (await lab.open().get('globe')!.tile({ face: 0, level: 0, x: 0, y: 0 }))!;

    // nothing is done twice
    expect((await lab.build())[0]!.fresh).toBe(0);

    lab.change('globe', { grain: '3 km' });
    const [second] = await lab.build();
    expect(second!.layer.finest).toBe(2);
    expect(second!.fresh).toBe(15);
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
    expect(holdToPromise(lab, PART, 20_000).broken).toEqual([]);
    expect([...edges(lab, lab.lines()).values()].filter((v) => v.size > 1)).toEqual([]);
  }, 90_000);

  it('goes on reading when a newer build takes the place of an old one', async () => {
    const lab = new Lab();
    lab.add('globe', { width: 720, height: 360 });
    await lab.build();
    const fields = lab.open();
    const other = new Lab();
    other.add('globe', { width: 720, height: 360, of: (up) => madeUp(up) + 100 });
    await other.build();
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
    const made: MadeUp = {
      ...{ width: 1440, height: 240, lon: [-180, 180], lat: [90, 30] },
      none: ([, , z]) => z > 0.9,
    };
    lab.add('globe', made);
    await lab.build();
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
    const [width, height] = [360, 360];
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
      net: { file: 'numbers.raw', numbers: 'u8', width, height, bands: 3, lon: [-45, 45], lat: [45, -45] },
    });
    await lab.build();
    const { is } = (await lab.open().get('globe')!.value([1, 0, 0]))!;
    // half the light is 188 of 255 to the eye, and not 128
    expect(is[0]! * 255).toBeCloseTo(188, 0);
    expect(is[1]! * 255).toBeCloseTo(255, 1);
    expect(is[2]! * 255).toBeCloseTo(128, 0);
  }, 30_000);
});
