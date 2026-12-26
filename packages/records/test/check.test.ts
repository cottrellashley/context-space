import { describe, expect, it } from 'vitest';
import { check, type Finding, type Recipe, shelf, type Written } from '../src/index.ts';

const here = shelf();
const sources = { s: { title: 'A source', url: 'https://example.org/a', read: '2026-12-26' } };
const good: Written = {
  id: 'battle-of-bunker-hill',
  tags: ['battle'],
  name: 'The Battle of Bunker Hill',
  say: 'A British army takes a hill and loses many men.',
  when: '1775-06-17',
  source: 's',
  matters: { across: 5e6, over: 200 },
  where: [{ at: { on: 'earth', point: [-71.06, 42.38] } }],
};
const with_ = (change: Partial<Written>): Finding[] =>
  check({ assets: [{ ...good, ...change }], sources }, here);
const said = (change: Partial<Written>): string =>
  with_(change)
    .map((f) => `${f.is}: ${f.say}`)
    .join('\n');

describe('checking a new asset', () => {
  it('finds nothing wrong with all that is here', () => {
    const all = check({ assets: here.assets }, { ...here, assets: [] });
    expect(all.filter((f) => f.is === 'no')).toEqual([]);
  });
  it('lets a good one in', () => expect(with_({})).toEqual([]));
  it('keeps out what has no source, no date or no place', () => {
    expect(said({ source: 'nowhere' })).toContain('not in the list of sources');
    expect(said({ when: '1777-02-30' })).toContain('no such day');
    expect(said({ where: [{ at: { on: 'earth', point: [0, 0] } }] })).toContain('missing place');
    expect(said({ where: [] })).toContain('no place');
  });
  it('keeps out words that were copied', () => {
    expect(said({ say: 'It was a turning point.[12]' })).toContain('copied');
  });
  it('finds what is here already, by its number, its id or its name, date and place', () => {
    expect(said({ same: { wikidata: 'Q34969' } })).toContain(
      'no: It is here already, as "benjamin-franklin"',
    );
    expect(said({ id: 'boston' })).toContain('no: It is here already');
    const twin = said({
      name: 'Battle of the Monongahela',
      when: '1755-07-09',
      where: [{ at: { on: 'earth', point: [-79.9, 40.4] } }],
    });
    expect(said({ name: 'The Battle of the Monongahela' })).toBe('');
    expect(twin).toContain('ask: It may be here already');
  });
  it('keeps out an event that puts somebody in two places at once', () => {
    const wrong = with_({ links: [{ as: 'there', to: 'benjamin-franklin' }] });
    expect(wrong).toMatchObject([{ id: 'benjamin-franklin', is: 'no' }]);
  });
  it('keeps the tags in order', () => {
    expect(said({ tags: ['fight'] })).toContain('There is no tag "fight"');
    expect(said({ tags: ['politics'] })).toContain('what it is');
    expect(said({ tags: ['battle', 'event'] })).toContain('need not say "event"');
    const fresh = (tags: NonNullable<Recipe['tags']>): string =>
      check({ assets: [], tags }, here)
        .map((f) => `${f.is}: ${f.say}`)
        .join('\n');
    expect(fresh({ siege: { name: 'Siege', means: 'A town is shut in.', in: ['battle'] } })).toMatch(
      /^ask: A new tag/,
    );
    expect(fresh({ wars: { name: 'Wars', means: 'Wars.', in: ['event'] } })).toContain('as "war"');
    expect(fresh({ odd: { name: 'Odd', means: 'Odd.' } })).toContain('under a tag');
    expect(fresh({ 'the-1770s': { name: '1770s', means: 'Ten years.', in: ['event'] } })).toContain(
      'not a tag',
    );
  });
  it('follows every link in a page', () => {
    const page = (text: string): string[] =>
      check({ assets: [{ ...good, page: 'hill' }], sources }, here, {
        files: { 'recipe.json': '', 'pages/hill.md': text },
      }).map((f) => f.say);
    expect(page('---\nname: The hill\n---\nA hill, near [Boston](go:boston@250).')).toEqual([]);
    expect(page('---\nname: The hill\n---\n[Away](go:nowhere@long)')).toHaveLength(2);
    expect(page('---\nname: The hill\n---\n<b>A hill</b>')).toHaveLength(1);
  });
  it('looks at what else is in the folder', () => {
    const files = {
      'recipe.json': '',
      'pages/lost.md': '',
      'sims/spin.ts': '',
      'sims/swing.json': '{"object": "pendulum", "numbers": {"length": "long"}}',
      'pictures/map.png': '',
      'run.sh': '',
    };
    const found = check({ assets: [good], sources }, here, { files }).map((f) => `${f.is} ${f.id}`);
    expect(found).toEqual([
      'no pages/lost.md',
      'no pages/lost.md',
      'ask sims/spin.ts',
      'no sims/swing.json',
      'no pictures/map.png',
      'no run.sh',
    ]);
  });
});
