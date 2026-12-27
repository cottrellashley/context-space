import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Area, search, slug, subjectAt } from '../src/contents.ts';
import { chance } from '../src/figures/buildup.ts';
import { figures } from '../src/figures/index.ts';
import { addressesIn, read } from '../src/markdown.ts';
import { pages, sourced } from '../src/written.ts';

const at = (path: string): URL => new URL(path, import.meta.url);
const site = JSON.parse(readFileSync(at('../../../public/data.json'), 'utf8')) as {
  nodes: { id: string }[];
  plates: { id: string }[];
};
const sims = [...readFileSync(at('../../../public/sims.js'), 'utf8').matchAll(/TS\.sim\("([^"]+)"/g)];
const names = [...pages.keys()];
const KNOWN: Record<string, readonly string[]> = {
  page: names,
  figure: Object.keys(figures),
  lesson: site.nodes.map((n) => n.id),
  plate: site.plates.map((p) => p.id),
  sim: sims.map((m) => m[1]!),
};

describe('the written pages', () => {
  it.each(names)('%s can be read, has sources, and leads somewhere', async (id) => {
    const page = await pages.get(id)!();
    expect(page.sources?.length).toBeGreaterThan(0);
    for (const { way, id: to, ago } of addressesIn(page)) {
      if (way === 'go') expect(ago === undefined || Number.isFinite(ago), to).toBe(true);
      else expect(KNOWN[way], `${way}:${to}`).toContain(to);
    }
  });
});

it('a page in a recipe has the sources of what points to it, once each', async () => {
  expect(pages.has('electron')).toBe(true);
  const page = { id: 'a', name: 'A', say: 'A', sources: [{ title: 'Mine', url: 'https://one' }] };
  const sources = {
    x: { title: 'One', url: 'https://one' },
    y: { title: 'Two', url: 'https://two' },
    z: { title: 'Three', url: 'https://three' },
  };
  const assets = [
    { page: 'a', source: 'x' },
    { page: 'a', source: 'y' },
    { page: 'b', source: 'z' },
  ];
  expect(sourced(page, { assets, sources }).sources?.map((s) => s.title)).toEqual(['Mine', 'Two']);
});

describe('reading a page', () => {
  const page = (body: string, head = 'name: A') => read('a', `---\n${head}\n---\n${body}`);
  it('takes dates, parts, simulations and sources apart', () => {
    const p = page(
      'It is *this*.\n\n- [1752](go:a@274) *One*. Said.\n- [Later](go:b@-5) *Two*. Said.\n\n## Part\n\nWords.\n\n- a\n- b\n\n[Look](sim:phasor?hbar=0.4)\n\n## Sources\n\n- [T](https://example.org)',
    );
    expect(p.say).toBe('It is *this*.');
    expect(p.stages?.map((s) => [s.at, s.go, s.name])).toEqual([
      [274, 'a', 'One'],
      [-5, 'b', 'Two'],
    ]);
    expect(p.parts?.[0]?.text).toEqual([
      'Words.',
      { list: ['a', 'b'] },
      { way: 'sim', id: 'phasor', words: 'Look', how: { hbar: '0.4' } },
    ]);
    expect(p.sources).toEqual([{ title: 'T', url: 'https://example.org' }]);
  });
  it('says what is wrong', () => {
    expect(() => read('a', 'Words')).toThrow('no head');
    expect(() => page('Words', 'gloss: b')).toThrow('no name');
    expect(() => page('Words', 'name: A\ncolour: red')).toThrow('means nothing');
    expect(() => page('## Part')).toThrow('no first paragraph');
    expect(() => page('Words <script>')).toThrow('HTML');
  });
});

it('two slits have dark places where one slit has none', () => {
  expect(chance(0, true)).toBe(1);
  expect(chance(1 / 12, true)).toBeCloseTo(0);
  expect(chance(1 / 12, false)).toBeGreaterThan(0.9);
});

describe('the contents', () => {
  const list = readFileSync(at('../../../public/plates.html'), 'utf8').match(
    /id="p-data"[^>]*>(.*?)<\/script>/s,
  )!;
  const all = JSON.parse(list[1]!) as Parameters<typeof search>[1] & { fields: readonly Area[] };
  const subjects = all.fields.flatMap((f) => f.plates);
  const lessons = site as unknown as Parameters<typeof search>[2];
  it('leads only to subjects and maps that there are', () => {
    const ids = new Set(subjects.map((s) => s.id));
    const maps = site.plates.map((p) => p.id);
    for (const s of subjects) {
      for (const to of [...Object.keys(s.needs), ...Object.keys(s.deeper)]) expect(ids, s.id).toContain(to);
      for (const m of s.maps) expect(maps, s.id).toContain(m.split('--')[0]);
    }
    expect(new Set(all.fields.map((f) => slug(f.name))).size).toBe(all.fields.length);
  });
  it('gives a subject its written page, if it has one', () => {
    const quantum = subjects.find((s) => s.name === 'Quantum mechanics')!;
    expect(subjectAt(quantum)).toBe('quantum-mechanics');
    expect(subjectAt(subjects.find((s) => s.id === 'geometry')!)).toBe('subject:geometry');
  });
  it('finds names before parts, and each page once', () => {
    const others = [{ name: 'Quantum mechanics', gloss: 'a page', open: 'quantum-mechanics' }];
    const found = search('quantum', all, lessons, others);
    expect(found[0]?.open).toBe('quantum-mechanics');
    expect(new Set(found.map((f) => f.open)).size).toBe(found.length);
    expect(search('entanglement', all, lessons).map((f) => f.open)).toContain('quantum-mechanics');
    expect(search('sum over', all, lessons)[0]?.open).toBe('lesson:paths');
    expect(search('q', all, lessons)).toEqual([]);
  });
});
