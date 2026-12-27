import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type Cell, cellName, moment, parentOf, type Vec3 } from '@hkp/contract';
import {
  endOf,
  type FieldLine,
  Fields,
  getWith,
  grainOf,
  HOLE,
  inOrder,
  readGrid,
  WIDE,
  writeGrid,
} from '@hkp/data';
import { makeFieldDirectory } from '@hkp/data/make';
import { beforeAll, describe, expect, it } from 'vitest';
import { Before } from '../disk.ts';
import { fileOf } from '../fetch.ts';
import { type MadeUp, madeUp } from '../made-up.ts';
import { type FieldRecipe, readFieldFolders, wrongIn } from '../recipe.ts';
import { chance, edges, holdToPromise, Lab, MOON, PART } from './lab.ts';

describe('a globe that was made up, so that the truth is known', () => {
  const made: MadeUp = { width: 1440, height: 720 };
  const lab = new Lab();
  beforeAll(async () => {
    lab.add('globe', made);
    await lab.build(4);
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
    const part = new Lab();
    part.add('globe', PART);
    await part.build();
    const deep = part.lines().filter((l) => l.cell.level === 2).length;
    expect(deep).toBeGreaterThan(0);
    expect(deep).toBeLessThan(16);
    // and wherever there is none, the coarser one is as good as the finest would be
    const field = part.open().get('globe')!;
    const r = chance(9);
    let few = 0;
    for (let k = 0; k < 1000; k++) {
      const [a, b] = [(r() - 0.5) * 1.3, (r() - 0.5) * 0.9];
      const up: Vec3 = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
      const { is, line } = (await field.value(up))!;
      if (line.cell.level === 2) continue;
      few++;
      // half a step of rounding in the source, its own error, and what the net leaves out
      expect(Math.abs(is[0]! - madeUp(up))).toBeLessThan(line.error + 3);
    }
    expect(few).toBeGreaterThan(100);
  }, 30_000);

  it('gives a grain and a step for each scale', async () => {
    const field = lab.open().get('globe')!;
    expect(field.grain(0)).toBeCloseTo((1.6 * MOON) / 256);
    expect(field.levelFor(3000)).toBe(2);
    const disk = new Before(lab.out, lab.lines());
    const steps = [0, 1].map((level) => disk.grid(lab.lines().find((l) => l.cell.level === level)!).step);
    expect(steps).toEqual([64, 32]);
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
    const tile = (await field.tile({ face: 2, level: 1, x: 1, y: 1 }))!;
    expect(count.trips).toBeLessThanOrEqual(4);
    expect(tile.bands[0]).toHaveLength(WIDE * WIDE);
    count.trips = 0;
    await field.tile({ face: 4, level: 1, x: 1, y: 1 });
    expect(count.trips).toBe(1);
  });

  it('comes out the same with one worker as with four', async () => {
    const one = new Lab();
    // a small piece with four levels, over the edge between two sides of the cube
    const part: MadeUp = { width: 200, height: 200, lon: [125, 145], lat: [10, -10] };
    one.add('globe', part);
    await one.build();
    const four = new Lab();
    four.add('globe', part);
    await four.build(4);
    expect(four.files()).toEqual(one.files());
  }, 60_000);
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

describe('maps of one thing at several dates', () => {
  const two = { width: 4, height: 2 };
  it('are a row, in which there is only one for each date', () => {
    const lab = new Lab();
    lab.add('crust', two, { when: '4.4 Ga' });
    lab.add('sea', two, { when: { from: '4.2 Ga', to: '4.1 Ga' } });
    lab.add('today', two, { when: { from: '4.1 Ga', to: '*' } });
    expect(readFieldFolders(lab.root)).toHaveLength(3);
    lab.change('today', { changes: 'in steps' });
    expect(() => readFieldFolders(lab.root)).toThrow('do not have the same "changes"');
    lab.change('today', { changes: 'slowly' } as never);
    expect(() => readFieldFolders(lab.root)).toThrow('"changes" can only be "in steps"');
    lab.add('today', two, { when: { from: '4.15 Ga', to: '*' } });
    expect(() => readFieldFolders(lab.root)).toThrow(
      'sea and today both say what the height of the moon was at the same time',
    );
  });
  it('say what has changed about them, also when no tile has', async () => {
    const lab = new Lab();
    lab.add('globe', two, { when: '4.4 Ga' });
    await lab.build();
    const root = lab.open().get('globe')!.about.root;
    lab.change('globe', { when: '4.3 Ga', changes: 'in steps' });
    await lab.build();
    const fields = lab.open();
    expect(fields.get('globe')!.about).toMatchObject({ root, changes: 'in steps' });
    expect(fields.at('moon', 'height', moment('4.3 Ga'))!.share).toBe(0);
    expect(fields.at('moon', 'height', moment('4.4 Ga'))).toBeUndefined();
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
