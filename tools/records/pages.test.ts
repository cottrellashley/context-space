import { expect, it } from 'vitest';
import type { Recipe } from '../../packages/records/src/index.ts';
import { readPages, siteHas } from './pages.ts';

const site = siteHas(new URL('../../', import.meta.url), ['boston']);
const recipe = { assets: [{ id: 'hill', page: 'hill', source: 's' }] } as unknown as Recipe;
const said = (body: string, head = 'name: The hill', more: Record<string, string> = {}): string[] =>
  readPages({ 'pages/hill.md': `---\n${head}\n---\n${body}`, ...more }, recipe, site).map((f) => f.say);

it('lets a page through when every address on it goes somewhere', () => {
  expect(
    said(
      'A hill near [Boston](go:boston@250), and [itself](go:hill).\n\n[Look](sim:swing)\n\n[Again](sim:phasor)\n\nSee [a lesson](lesson:paths) and [an electron](page:electron).',
      'name: The hill\nfigure: buildup',
      { 'sims/swing.json': '{"object": "pendulum", "numbers": {"length": 1.2}}' },
    ),
  ).toEqual(['The site can not show this yet. A reader sees only its caption.']);
});
it('says which address goes nowhere', () => {
  expect(said('Gone [away](go:nowhere), to [a lesson](lesson:none).\n\n[Look](sim:none)')).toHaveLength(3);
  expect(said('A hill.', 'name: The hill\nidea: [Nothing](idea:none)')).toEqual(['There is no idea "none".']);
});
it('says when the engine has no such thing, or not with that number', () => {
  const swing = (text: string): string[] =>
    readPages({ 'sims/swing.json': text }, recipe, site)
      .filter((f) => f.is === 'no')
      .map((f) => f.say);
  expect(swing('{"object": "pendulum"}')).toEqual([]);
  expect(swing('{"object": "pendulums"}')[0]).toContain('There is nothing called "pendulums"');
  expect(swing('{"object": "pendulum", "numbers": {"length": 1e9}}')[0]).toContain('is not in that');
});
it('hands on what the reader of pages says', () => {
  expect(said('A <b>hill</b>.')[0]).toContain('HTML');
  expect(said('A hill.', 'gloss: high')[0]).toContain('no name');
});
