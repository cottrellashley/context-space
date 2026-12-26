import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { sources } from '../../packages/assets/src/sources.ts';
import { points } from '../rings.ts';

const folder = new URL('../../packages/assets/src/earth/data/', import.meta.url);
const read = (file: string) => JSON.parse(readFileSync(new URL(file, folder), 'utf8'));
const rising = (list: readonly number[]): boolean => list.every((v, i) => i === 0 || v > list[i - 1]!);

describe('the data of the Earth', () => {
  it('names only sources that are in the list', () => {
    for (const file of readdirSync(folder))
      for (const id of read(file).sources) expect(sources[id], `${file}: ${id}`).toBeDefined();
  });

  it('has curves in order of time, and a source for all that is not a guess', () => {
    for (const [name, curve] of Object.entries<any>(read('curves.json').curves)) {
      expect(rising(curve.keys.map((k: any) => k[0])), name).toBe(true);
      for (const [at, value, source, sure] of curve.keys) {
        expect(Number.isFinite(value), `${name} at ${at}`).toBe(true);
        expect(['measured', 'modelled', 'guess']).toContain(sure);
        if (sure !== 'guess') expect(source, `${name} at ${at}`).toBeTruthy();
        if (curve.between === 'log') expect(value, `${name} at ${at}`).toBeGreaterThan(0);
      }
    }
  });

  it('has moments that begin before they end and say one thing', () => {
    for (const m of read('moments.json').moments) {
      expect(m.at, m.id).toBeGreaterThanOrEqual(m.until);
      expect(m.say.match(/\.(\s|$)/g), m.id).toHaveLength(1);
    }
  });

  it('has a plate for every piece of land, starting where the land is today', () => {
    const { plates, shapes, step } = read('plates.json');
    const known = new Map<number, any>(plates.map((p: any) => [p.id, p]));
    for (const p of plates) {
      expect(p.at[0], `${p.id}`).toBe(0);
      expect(rising(p.at), `${p.id}`).toBe(true);
      expect(p.turn).toHaveLength(p.at.length);
      for (const q of p.turn) expect(Math.hypot(...q)).toBeCloseTo(1, 3);
      expect(Math.abs(p.turn[0][3]), `${p.id} today`).toBeCloseTo(1, 3);
    }
    for (const s of shapes) {
      expect(known.has(s.plate)).toBe(true);
      expect(s.from).toBeGreaterThan(s.to);
      const ring = points(s.ring);
      expect(ring.length).toBeGreaterThan(3);
      const [[u, v], [x, y]] = [ring[0]!, ring.at(-1)!];
      expect(y, `a ring of ${s.plate} is open`).toBe(v);
      // A ring that goes round a pole comes back to where it began one whole turn later.
      expect(Math.abs(x - u) % (360 / step), `a ring of ${s.plate} is open`).toBeCloseTo(0, 6);
    }
  });

  it('covers about as much of the globe with land today as there is', () => {
    const { shapes, step } = read('today.json');
    let share = 0;
    for (const s of shapes.filter((s: any) => s.kind === 'coast')) {
      const ring = points(s.ring).map(([u, v]) => [(u * step * Math.PI) / 180, (v * step * Math.PI) / 180]);
      let area = 0;
      for (let i = 1; i < ring.length; i++) {
        const [[a, b], [c, d]] = [ring[i - 1]!, ring[i]!] as [number[], number[]];
        area += ((c! - a!) * (Math.sin(b!) + Math.sin(d!))) / -2;
      }
      // A ring round a pole does not close in longitude, and what is over it is counted from the equator.
      if (Math.abs(ring.at(-1)![0]! - ring[0]![0]!) > 6) area = 2 * Math.PI - Math.abs(area);
      share += area / (4 * Math.PI);
    }
    expect(share).toBeGreaterThan(0.28);
    expect(share).toBeLessThan(0.3);
  });

  it('was made by scripts that are here', () => {
    for (const f of ['curves.ts', 'plates.py', 'today.py', 'evidence/gathered.json'])
      expect(existsSync(new URL(f, import.meta.url)), f).toBe(true);
  });
});
