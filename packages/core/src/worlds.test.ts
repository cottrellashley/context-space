import type { Entry } from '@hkp/records';
import { describe, expect, it } from 'vitest';
import type { Asset, Shelf } from './asset.ts';
import { make, names } from './testing/universe.ts';
import type { Universe } from './universe.ts';

const about = { kind: 'field', tags: ['idea'], over: 1e10, links: [], source: { title: 'Us', url: '' } };
const field = (id: string, name: string, from: number): Asset => ({
  ...{ ...about, id, name, type: 'field', from, to: Number.POSITIVE_INFINITY, across: 1, say: 'A field.' },
  arrive: { year: 2026, across: 1 },
});
const FIELDS = [field('physics', 'Physics', -600), field('biology', 'Biology', -350)];
const fields: Shelf = {
  loose: FIELDS.map((asset) => ({ asset, where: () => undefined })),
  asset: (id) => FIELDS.find((f) => f.id === id),
  where: () => undefined,
};
/** An idea of our own, so that no change in the records can alter what is tested here. */
const SPARKS: Entry = {
  id: 'sparks-are-lightning',
  type: 'idea',
  name: 'Sparks are small lightning',
  say: 'What cracks from a jar is what falls from a cloud.',
  when: '1749/..',
  links: [{ as: 'held by', to: 'benjamin-franklin', when: '1749/1790' }],
  matters: { across: 3e6, over: 300 },
  arrive: { when: '1752-06', across: 9e5, at: 'benjamin-franklin' },
  source: 'wp-herschel',
} as unknown as Entry;

/** A universe with a mind: two fields, an idea in one of them, and the man who had it beside it. */
function both(): Universe {
  const u = make([SPARKS]);
  u.add(fields);
  u.mind.places(
    (id) =>
      ({
        physics: { object: 'physics', at: [-0.4, -0.2] as const, across: 0.5, wide: 9 },
        biology: { object: 'biology', at: [0.5, 0.3] as const, across: 0.5, wide: 9 },
        'sparks-are-lightning': { object: 'physics', at: [-0.45, -0.1] as const, across: 0.12, wide: 0.6 },
        'benjamin-franklin': { object: 'physics', at: [-0.42, -0.12] as const, across: 0.12, wide: 0.6 },
      })[id],
  );
  u.go({ shown: 'both' });
  return u;
}

describe('two worlds', () => {
  it('moves one and leaves the other where it is', () => {
    const u = both();
    const { mind, ...own } = u.state;
    u.go({ mind: { year: -300, across: 0.3, at: [0.5, 0.3] } });
    expect(u.state).toEqual({ ...own, mind: { ...mind, year: -300, across: 0.3, at: [0.5, 0.3] } });
    const before = u.state.mind;
    u.go({ object: 'mars', year: -3e9, across: 2e6, at: [10, 5] });
    u.moved({ at: [40, 5], year: -2.9e9 });
    expect(u.state.mind).toBe(before);
    // nothing about the place, the date or the scale of one is a limit for the other
    expect(u.state).toMatchObject({ object: 'mars', year: -2.9e9, mind: { year: -300 } });
    u.mind.moved({ year: 1905, at: [0, 0] });
    expect(u.state).toMatchObject({ object: 'mars', year: -2.9e9, at: [40, 5], mind: { year: 1905 } });
  });

  it('gives each journey to whoever carries the eye there', () => {
    const u = both();
    const [out, inside]: object[][] = [[], []];
    u.carry((j) => out!.push(j));
    u.mind.carry((j) => inside!.push(j));
    u.go({ mind: { object: 'biology', at: [0.5, 0.3], across: 0.5 } });
    expect(out).toEqual([]);
    expect(inside).toEqual([{ object: 'biology', at: [0.5, 0.3], across: 0.5 }]);
    expect(u.state.mind.object).toBe('mind');
    u.go({ year: 1066.5 });
    expect(out).toEqual([{ year: 1066.5 }]);
    expect(inside).toHaveLength(1);
    // the link of this view leads to where both are going
    const other = both();
    other.follow(u.address);
    expect(other.state).toMatchObject({ year: 1066.5, mind: { object: 'biology', at: [0.5, 0.3] } });
  });

  it('shows by the same rule in the mind what can be seen in the universe', () => {
    const u = both();
    u.go({ mind: { year: 1800, across: 1, at: [0, 0] } });
    expect(names(u.mind)).toEqual(expect.arrayContaining(['physics', 'biology']));
    expect(names(u.mind)).not.toContain('sparks-are-lightning');
    u.go({ mind: { across: 0.2, at: [-0.4, -0.15] } });
    expect(names(u.mind)).toContain('sparks-are-lightning');
    expect(names(u.mind)).not.toContain('biology');
    const spark = u.mind.seen.find((s) => s.id === 'sparks-are-lightning')!;
    expect(spark).toMatchObject({ at: [-0.45, -0.1], by: [], touch: true });
    u.go({ mind: { year: 1770 } });
    expect(u.mind.seen.find((s) => s.id === 'sparks-are-lightning')!.by).toEqual(['benjamin-franklin']);
    u.go({ mind: { year: 1400 } });
    expect(names(u.mind)).not.toContain('sparks-are-lightning');
    expect(names(u.mind)).toContain('physics');
    u.go({ mind: { year: -2000 } });
    expect(names(u.mind)).toEqual([]);
    // and it does not matter to this what the universe is doing
    u.go({ object: 'mars', year: -3e9, mind: { year: 1800 } });
    expect(names(u.mind)).toContain('sparks-are-lightning');
  });

  it('has nothing on its map before somebody lays it out, and takes in what comes later', () => {
    const u = make();
    u.mind.moved({ across: 1 });
    expect(u.mind.seen).toEqual([]);
    u.mind.places((id) => (id === 'physics' ? { object: 'physics', at: [0, 0], across: 0.5 } : undefined));
    expect(u.mind.seen).toEqual([]);
    u.add(fields);
    expect(names(u.mind)).toEqual(['physics']);
    // laid out again, everything is where it is now and nowhere else
    u.mind.places((id) => (id === 'physics' ? { object: 'physics', at: [0.3, 0], across: 0.5 } : undefined));
    expect(u.mind.seen.map((s) => s.at)).toEqual([[0.3, 0]]);
  });
});

describe('the concept that joins them', () => {
  it('is shown by each in its own way', () => {
    const u = both();
    u.go({ year: 1700, across: 2e7, at: [100, 10] });
    u.visit('sparks-are-lightning');
    expect(u.state).toMatchObject({ picked: 'sparks-are-lightning', object: 'earth', shown: 'both' });
    expect(u.state.year).toBeCloseTo(1752.5, 0);
    expect(u.state.mind).toMatchObject({ object: 'physics', at: [-0.45, -0.1], across: 0.12, year: 2026 });
    expect(names(u)).toContain('sparks-are-lightning');
    expect(names(u.mind)).toContain('sparks-are-lightning');
  });

  it('leaves the universe as it is when only the mind has a place for it, and the other way round', () => {
    const u = both();
    u.visit('benjamin-franklin');
    const { mind: _, picked: __, ...own } = u.state;
    expect(own).toMatchObject({ track: 'benjamin-franklin', running: true });
    u.visit('biology');
    expect(u.state).toMatchObject({ ...own, picked: 'biology', mind: { object: 'biology' } });
    const { mind } = u.state;
    u.visit('laki-1783');
    expect(u.state.picked).toBe('laki-1783');
    expect(u.state.mind).toBe(mind);
  });

  it('brings in the world that has it, if that is not on the page', () => {
    const u = both();
    u.go({ shown: 'universe' });
    u.visit('sparks-are-lightning');
    expect(u.state.shown).toBe('universe');
    u.visit('biology');
    expect(u.state.shown).toBe('mind');
    u.visit('sparks-are-lightning');
    expect(u.state.shown).toBe('mind');
    u.visit('laki-1783');
    expect(u.state.shown).toBe('universe');
    // whoever asks can say what should be shown
    u.visit('biology', { shown: 'both' });
    expect(u.state.shown).toBe('both');
  });

  it('keeps the date of the mind, unless nobody had thought of it by then', () => {
    const u = both();
    u.go({ mind: { year: 1800 } });
    u.visit('sparks-are-lightning');
    expect(u.state.mind.year).toBe(1800);
    u.go({ mind: { year: 1400 } });
    u.visit('sparks-are-lightning');
    expect(u.state.mind.year).toBeCloseTo(1752.5, 0);
  });

  it('is let go only when it is out of both pictures', () => {
    const u = both();
    u.visit('sparks-are-lightning');
    u.moved({});
    u.mind.moved({});
    u.moved({ year: 1500 });
    u.mind.moved({});
    expect(u.state.picked).toBe('sparks-are-lightning');
    u.mind.moved({ at: [0.6, 0.4], across: 0.1 });
    expect(u.state.picked).toBeUndefined();
    // a world that is not on the page does not keep it
    u.visit('sparks-are-lightning');
    u.moved({});
    u.go({ shown: 'universe' });
    u.moved({ year: 1500 });
    expect(u.state.picked).toBeUndefined();
  });

  it('is not let go while one of them is still on the way to it', () => {
    const u = both();
    u.mind.carry(() => undefined);
    u.visit('sparks-are-lightning');
    u.moved({});
    u.moved({ year: 1500 });
    expect(u.state.picked).toBe('sparks-are-lightning');
    u.mind.moved({ object: 'physics', at: [-0.45, -0.1], across: 0.12 });
    expect(u.state.picked).toBe('sparks-are-lightning');
  });
});

describe('the mind in a link', () => {
  it('leads back to both views', () => {
    const u = both();
    u.go({ object: 'mars', year: 2012.6, across: 9e5, at: [137.4, -4.6] });
    u.go({ mind: { object: 'physics', across: 0.25, at: [-0.4, 0.1], year: -585.5 } });
    expect(u.address).toContain('shown=both&mind=physics,0.25,-0.4,0.1,-585.5');
    const other = both();
    other.go({ shown: 'universe' });
    expect(other.follow(u.address)).toBe(true);
    expect(other.state).toEqual(u.state);
  });

  it('says nothing of a mind that is not on the page', () => {
    const u = both();
    u.go({ shown: 'universe' });
    expect(u.address).not.toMatch(/mind|shown/);
  });

  it('is one step to open and one to go to something in it, and Back closes it again', () => {
    const u = both();
    u.go({ shown: 'universe' });
    const links = [u.address];
    u.onstep((_, came) => links.push(came));
    u.go({ shown: 'both' });
    u.mind.moved({ at: [0.1, 0.1] });
    u.visit('biology');
    u.go({ mind: { across: 0.2 } });
    expect(links).toHaveLength(3);
    u.follow(links[1]!, true);
    expect(u.state).toMatchObject({ shown: 'both', mind: { object: 'mind' } });
    u.follow(links[0]!, true);
    expect(u.state.shown).toBe('universe');
  });
});
