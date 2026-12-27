import type { Mat, Vec } from '@hkp/solid';
import { describe, expect, it } from 'vitest';
import { Closer, gradeFor, onPage, scaleOf, type View } from '../src/closer.ts';
import type { Chip } from '../src/gl.ts';
import { onBall } from '../src/shapes.ts';

const D = Math.PI / 180;
/** The Earth from right above a spot, so many of its radii high, with the north up, on a page of 390 by 844. */
function above(lon: number, lat: number, high: number): View {
  const at = onBall(lon, lat);
  const east: Vec = [-Math.sin(lon * D), 0, -Math.cos(lon * D)];
  const north: Vec = [
    at[1] * east[2] - at[2] * east[1],
    at[2] * east[0] - at[0] * east[2],
    at[0] * east[1] - at[1] * east[0],
  ];
  const focal = 545;
  return {
    frame: [...east, ...north, ...at] as unknown as Mat,
    c0: [0, 0, -1 - high],
    eye: at.map((v) => v * (1 + high)) as unknown as Vec,
    lens: [(2 * focal) / 390, (2 * focal) / 844, 0, 0],
    focal,
  };
}
const mesh = { points: new Float32Array(18), order: new Uint32Array(3) };
const lines = { ends: new Float32Array(9) };

function page(rows: readonly string[]) {
  const asked: string[] = [];
  const dropped: unknown[] = [];
  const left = { data: new Uint8Array() };
  let n = 0;
  const chip = {
    texture: (_w: number, _h: number, data: Uint8Array) => {
      left.data = data;
      return 'left';
    },
    mesh: () => ({ mesh: n++ }),
    lines: () => ({ lines: n++ }),
    drop: (h: unknown) => dropped.push(h),
  } as unknown as Chip;
  const closer = new Closer(chip, rows[0]!.length, rows.length, (r, c, g) => asked.push(`${r}-${c}.${g}`));
  closer.knows({ rows, cell: 180 / rows.length });
  /** How much of the coarser map is left in a square. */
  const rest = (r: number, c: number): number => left.data[(r * rows[0]!.length + c) * 4]! / 255;
  return { closer, asked, dropped, rest };
}
/** Squares of 10 degrees. All of them have a shore. */
const world = Array.from({ length: 18 }, () => 'x'.repeat(36));

describe('coming closer', () => {
  it('asks for a finer grade the larger a kilometre is on the page', () => {
    expect([500, 5000, 50_000].map((s) => gradeFor(s))).toEqual([0, 1, 2]);
    expect(scaleOf(above(0, 0, 0.1))).toBeCloseTo(5450, 5);
  });
  it('knows which squares are on the page and which are not', () => {
    const v = above(5, 5, 0.1);
    const round = 0.13;
    expect(onPage(v, onBall(5, 5), round)).toBe(true);
    expect(onPage(v, onBall(35, 5), round)).toBe(false);
    expect(onPage(v, onBall(185, -5), round)).toBe(false);
    // right over the pole
    expect(onPage(above(0, 90, 0.1), onBall(120, 85), round)).toBe(true);
  });
  it('asks for nothing from far off, and first for what is right below', () => {
    const { closer, asked } = page(world);
    closer.step(above(5, 5, 2), 0.1);
    expect(asked).toEqual([]);
    closer.step(above(5, 5, 0.1), 0.1);
    expect(asked[0]).toBe('8-18.1');
    expect(asked.length).toBeLessThanOrEqual(6);
    expect(closer.behind).toBeGreaterThan(0);
  });
  it('lets a square come in over the coarser map, and only then takes that away', () => {
    const { closer, asked, rest } = page(world);
    const v = above(5, 5, 0.1);
    closer.step(v, 0.1);
    closer.got(8, 18, 1, { mesh, lines });
    closer.step(v, 0.1);
    const [first] = closer.each();
    expect(first!.seen).toBeGreaterThan(0);
    expect(first!.seen).toBeLessThan(1);
    expect(rest(8, 18)).toBe(1);
    for (let i = 0; i < 10; i++) closer.step(v, 0.1);
    expect([...closer.each()].map((s) => s.seen)).toEqual([1]);
    expect(rest(8, 18)).toBe(0);
    // it is not asked for twice
    expect(asked.filter((a) => a === '8-18.1').length).toBe(1);
    // and from far off the coarser map is back
    for (let i = 0; i < 20; i++) closer.step(above(5, 5, 2), 0.1);
    expect([...closer.each()]).toEqual([]);
    expect(rest(8, 18)).toBe(1);
  });
  it('shows another grade until the one that is wanted has come', () => {
    const { closer } = page(world);
    closer.step(above(5, 5, 0.1), 1);
    closer.got(8, 18, 1, { mesh, lines });
    closer.step(above(5, 5, 0.02), 1);
    expect([...closer.each()].length).toBe(1);
    closer.got(8, 18, 2, { mesh, lines });
    closer.step(above(5, 5, 0.02), 1);
    closer.step(above(5, 5, 0.02), 1);
    expect([...closer.each()].length).toBe(1);
  });
  it('keeps the coarser map where a square did not come, and asks for it again later', () => {
    const { closer, asked, rest } = page(world);
    const v = above(5, 5, 0.1);
    closer.step(v, 0.1);
    // nothing comes of any of them
    const none = (): void => {
      for (const a of asked.splice(0)) {
        const [r, c, g] = a.split(/[-.]/).map(Number) as [number, number, number];
        closer.got(r, c, g);
        all.push(a);
      }
    };
    const all: string[] = [];
    none();
    const often = (): number => all.filter((a) => a === '8-18.1').length;
    for (let i = 0; i < 100; i++) {
      closer.step(v, 0.1);
      none();
    }
    expect([often(), rest(8, 18)]).toEqual([1, 1]);
    for (let i = 0; i < 110; i++) {
      closer.step(v, 0.1);
      none();
    }
    expect(often()).toBe(2);
  });
  it('gives back what was in view longest ago when there is too much of it', () => {
    const { closer, dropped } = page(world);
    for (let lat = -80; lat <= 80; lat += 5)
      for (let lon = -175; lon < 180; lon += 15) {
        closer.step(above(lon, lat, 0.1), 1);
        const [row, column] = [Math.floor((90 - lat) / 10), Math.floor((lon + 180) / 10)];
        closer.got(row, column, 1, { mesh, lines });
      }
    expect(dropped.length).toBeGreaterThan(100);
  });
});
