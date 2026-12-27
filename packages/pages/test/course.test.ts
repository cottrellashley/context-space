import { readFileSync } from 'node:fs';
import { beforeEach, expect, it, vi } from 'vitest';
import { hasRead, lastRead, lessonsOf, reads, startOf } from '../src/course.ts';

const data = JSON.parse(
  readFileSync(new URL('../../../public/data.json', import.meta.url), 'utf8'),
) as Parameters<typeof lessonsOf>[0] & { plates: { id: string; nodes?: object }[] };
const kept = new Map<string, string>();
beforeEach(() => {
  kept.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => kept.set(k, v),
  });
});

it('has every lesson of a map once, in an order', () => {
  for (const p of data.plates.filter((p) => p.nodes)) {
    const ids = lessonsOf(data, p.id).map((i) => i.id);
    expect(ids.toSorted(), p.id).toEqual(Object.keys(p.nodes!).toSorted());
  }
});
it('keeps what the site has kept, and adds what is read', () => {
  const was = {
    nodes: { paths: { status: 'got', seen: 5, t: 5, quiz: { 0: { ok: true } } } },
    last: 'paths',
    route: 'wilson',
    rev: 'a',
  };
  kept.set('ts.progress.v1', JSON.stringify(was));
  reads('paths');
  reads('oscillator');
  const now = JSON.parse(kept.get('ts.progress.v1')!);
  expect(now).toMatchObject({ route: 'wilson', rev: 'a', last: 'oscillator' });
  expect(now.nodes.paths).toMatchObject({ status: 'got', seen: 5, quiz: { 0: { ok: true } } });
  expect([hasRead('oscillator'), hasRead('gaussian'), lastRead()]).toEqual([true, false, 'oscillator']);
  expect(startOf(data, 'integral')?.id).not.toBe('paths');
});
it('can be read when what was kept is broken', () => {
  kept.set('ts.progress.v1', '{');
  expect(startOf(data, 'integral')?.id).toBe('paths');
});
