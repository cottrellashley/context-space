import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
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
