import { cellAt, cellName, type Vec3 } from '@hkp/contract';
import { describe, expect, it } from 'vitest';
import { type MadeUp, madeUp } from '../made-up.ts';
import { edges, Lab, ROUGH } from './lab.ts';

describe('a finer map of one part', () => {
  it('goes over into the map of the whole without a step at its edge', async () => {
    const lab = new Lab();
    lab.add('globe', ROUGH);
    await lab.build();
    const before = lab.files();
    // the finer map knows two hills that the first one has never seen, and lies 40 m higher everywhere
    const bump = (up: Vec3, lon: number): number => {
      const a = (lon * Math.PI) / 180;
      return 500 * Math.exp(-((up[0] - Math.cos(a)) ** 2 + (up[1] - Math.sin(a)) ** 2 + up[2] ** 2) / 0.0004);
    };
    const hill = (up: Vec3): number => madeUp(up) + 40 + bump(up, 20) + bump(up, 18.3);
    // one stands in the middle, and one on the edge of the finer map, which would cut it in two
    const part: MadeUp = { width: 140, height: 140, lon: [18, 22], lat: [2, -2], of: hill };
    // its source is less sure than that of the first map, which must not tear the two apart
    lab.add('hill', part, { over: 'globe', blend: '20 km', off: 4 });
    const [, over] = await lab.build();
    expect(over!.layer.finest).toBe(4);
    expect(over!.fresh).toBeGreaterThan(2);
    const after = lab.files();
    for (const [name, bytes] of before) expect(after.get(name) === bytes, name).toBe(true);

    const field = lab.open().get('globe')!;
    const names = new Set(lab.lines().map((l) => cellName(l.cell)));
    for (const l of lab.lines()) if (l.cell.level) expect(names).toContain(field.cost(l).until);
    const middle: Vec3 = [Math.cos(Math.PI / 9), Math.sin(Math.PI / 9), 0];
    const top = (await field.value(middle))!;
    expect(Math.abs(top.is[0]! - hill(middle))).toBeLessThan(8);
    expect(field.about.layers[top.line.layer]!.id).toBe('hill');
    // the coarse tile is as it was, and now says that it is further off than was known
    expect(Math.max(...lab.lines().flatMap((l) => (l.layer ? [] : [l.error])))).toBeGreaterThan(400);
    expect([...edges(lab, lab.lines()).values()].filter((v) => v.size > 1)).toEqual([]);

    // along a line from well outside into the middle, no step is larger than the ground itself makes
    const along: number[] = [];
    for (let k = 0; k <= 800; k++) {
      const a = ((15.8 + (k / 800) * 4.2) * Math.PI) / 180;
      along.push((await field.value([Math.cos(a), Math.sin(a), 0]))!.is[0]!);
    }
    const steps = along.slice(1).map((v, i) => Math.abs(v - along[i]!));
    // one step here is 160 m on the ground, and the 40 m are spread over 20 km
    expect(Math.max(...steps)).toBeLessThan(12);
  }, 90_000);

  it('is made anew when the one under it gets finer, and its old tiles are said to be over', async () => {
    const lab = new Lab();
    lab.add('globe', ROUGH, { grain: '12 km' });
    const part: MadeUp = { width: 150, height: 150, lon: [10, 20], lat: [5, -5] };
    lab.add('part', part, { over: 'globe', blend: '50 km', grain: '3 km' });
    await lab.build();
    const cell = cellAt([Math.cos(0.26), Math.sin(0.26), 0], 2);
    const [coarse, fine] = [{ ...cell, level: 0, x: 0, y: 0 }, cell];
    const field = lab.open().get('globe')!;
    const tiles = [(await field.tile(coarse))!, (await field.tile(fine))!];
    expect(tiles.map((t) => t.layer)).toEqual([0, 1]);
    lab.change('globe', { grain: '8 km' });
    const [below, above] = await lab.build();
    expect([below!.layer.finest, above!.layer.finest]).toEqual([1, 2]);
    // they go over into each other at the edge, so the one follows from the other
    const now = lab.open().get('globe')!;
    expect(tiles.map((t) => now.stands(t))).toEqual([true, false]);
  }, 30_000);
});
