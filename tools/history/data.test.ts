import { readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { sources } from '../../packages/assets/src/sources.ts';
import { ringOf } from '../lines.ts';

const folder = new URL('../../packages/assets/src/history/data/', import.meta.url);
const text = (file: string): string => readFileSync(new URL(file, folder), 'utf8');
const index = JSON.parse(text('borders.json'));
const { reach } = JSON.parse(text('reach.json'));
const states = new Map<string, any>(index.polities.map((p: any) => [p.id, p]));
const at = (id: string, year: number): number => {
  const line: number[] = reach[id];
  let km2 = 0;
  for (let i = 0; i < line.length && line[i]! <= year; i += 2) km2 = line[i + 1]!;
  return km2;
};

describe('the borders of states', () => {
  it('names its source, with its terms and its warning', () => {
    for (const id of index.sources) expect(sources[id]?.licence, id).toBeDefined();
    expect(sources['bennett-2025']!.credit).toContain('dispute');
  });

  it('covers time from end to end, in files a phone can fetch', () => {
    index.periods.forEach((p: any, i: number) => {
      if (i) expect(p.from).toBe(index.periods[i - 1].to);
      expect(statSync(new URL(p.file, folder)).size).toBeGreaterThan(0);
      expect(gzipSync(text(p.file)).length, p.file).toBeLessThan(200_000);
    });
    expect(index.periods.at(-1).to).toBe(2026);
  });

  it('closes every ring, and has a state for every outline', () => {
    for (const p of index.periods) {
      const { lines, spans } = JSON.parse(text(p.file));
      for (const s of spans) {
        expect(states.has(s.polity), s.polity).toBe(true);
        expect(s.from).toBeLessThan(s.to);
        for (const list of s.rings) {
          const ring = ringOf(list, lines);
          expect(ring.length, `${s.polity} ${s.from}`).toBeGreaterThan(3);
          expect(ring.at(-1), `${s.polity} ${s.from}`).toEqual(ring[0]);
        }
      }
    }
  });

  it('shows a state once at any moment', () => {
    for (const p of index.periods) {
      const last = new Map<string, number>();
      for (const s of JSON.parse(text(p.file)).spans) {
        expect(s.from, `${s.polity} ${s.from}`).toBeGreaterThanOrEqual(last.get(s.polity) ?? -9999);
        last.set(s.polity, s.to);
      }
    }
  });

  it('sees Rome come and go', () => {
    expect(at('roman-republic', -300)).toBeGreaterThan(0);
    expect(at('roman-empire', 117)).toBeGreaterThan(5_000_000);
    expect(at('roman-empire', 600)).toBe(0);
    expect(at('eastern-roman-empire', 450)).toBeGreaterThan(0);
  });

  it('knows which whole a colony belonged to', () => {
    expect(states.get('british-empire-whole').whole).toBe(true);
    for (const p of index.polities) for (const id of p.of ?? []) expect(states.get(id)?.whole, id).toBe(true);
  });
});

describe('how people lived', () => {
  const { at, sure, regions, lines, levels, sources: named } = JSON.parse(text('ways.json'));
  const kinds = ['foraging', 'shifting', 'farming', 'herding', 'cities'];
  /** In how many regions a way of living had at least this level. */
  const count = (kind: string, year: number, level: number): number =>
    regions.filter((r: any) => Number(r[kind][at.indexOf(year)]) >= level).length;

  it('has an answer for every region at every date, and says which date is a guess', () => {
    expect(regions).toHaveLength(146);
    for (const id of named) expect(sources[id]?.credit, id).toBeDefined();
    expect(sure).toHaveLength(at.length);
    for (const r of regions)
      for (const kind of kinds) {
        expect(r[kind], `${r.name}: ${kind}`).toHaveLength(at.length);
        for (const level of r[kind]) expect(levels[level], `${r.name}: ${kind}`).toBeDefined();
      }
  });

  it('counts what the study itself counted', () => {
    expect(count('foraging', -8050, 2)).toBe(120);
    expect(count('farming', -4050, 2)).toBe(12);
    expect(count('farming', -50, 2)).toBe(65);
    expect(count('shifting', -1050, 2)).toBe(75);
    expect(count('herding', -1050, 2)).toBe(64);
  });

  it('closes every ring', () => {
    for (const r of regions) {
      expect(r.rings.length, r.name).toBeGreaterThan(0);
      for (const list of r.rings) {
        const ring = ringOf(list, lines);
        expect(ring.at(-1), r.name).toEqual(ring[0]);
      }
    }
  });
});
