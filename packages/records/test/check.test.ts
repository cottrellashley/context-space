import { describe, expect, it } from 'vitest';
import { check, type Entry, type Finding, shelf } from '../src/index.ts';

const here = shelf();
const sources = { s: { title: 'A source', url: 'https://example.org/a', read: '2026-12-26' } };
const good: Entry = {
  id: 'battle-of-saratoga',
  type: 'event',
  kind: 'battle',
  name: 'The Battles of Saratoga',
  say: 'A British army is surrounded and gives itself up.',
  when: '1777-09-19/1777-10-17',
  source: 's',
  matters: { across: 5e6, over: 200 },
  where: [{ at: { on: 'earth', point: [-73.65, 43] } }],
};
const with_ = (change: Partial<Entry>): Finding[] =>
  check({ entries: [{ ...good, ...change }], sources }, here);
const said = (change: Partial<Entry>): string =>
  with_(change)
    .map((f) => `${f.is}: ${f.say}`)
    .join('\n');

describe('checking a new asset', () => {
  it('finds nothing wrong with all that is here', () => {
    const all = check({ entries: here.entries }, { ...here, entries: [] });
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
});
