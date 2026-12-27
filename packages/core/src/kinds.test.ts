import { sources, things } from '@hkp/chosen';
import { describe, expect, it } from 'vitest';
import { chosenShelf, recordShelf } from './shelves.ts';
import { make, records, start } from './testing/universe.ts';
import { Universe } from './universe.ts';

const HELD = [
  'universe galaxy solar-system sun earth mars venus moon black-hole supergiant red-dwarf neutron-star',
  'exoplanet hot-jupiter jupiter uranus',
].join(' ');
function sky(): Universe {
  const objects = Object.fromEntries(HELD.split(' ').map((id) => [id, {}]));
  const u = new Universe({
    start,
    objects: { ...objects, 'black-hole': { record: 'cygnus-x-1' } },
    lenses: records.lenses,
  });
  u.add(recordShelf(records));
  u.add(chosenShelf(things, sources, records));
  return u;
}
const ids = (list: readonly { readonly id: string }[]): string[] => list.map((a) => a.id);
const AGO = 1e6;

describe('what there is of a type', () => {
  it('is true to the date', () => {
    const u = sky();
    const planets = (year: number): string[] => ids(u.kinds('planet', year));
    expect(planets(2026)).toEqual([
      'earth',
      'mars',
      'venus',
      'exoplanet',
      'jupiter',
      'hot-jupiter',
      'uranus',
      'neptune',
      'saturn',
      'mercury',
    ]);
    // no Earth before the Earth, though other stars had planets
    expect(planets(-5000 * AGO)).toEqual(['exoplanet', 'hot-jupiter']);
    expect(planets(-13000 * AGO)).toEqual([]);
    // and none after the Sun has swallowed it
    expect(planets(8000 * AGO)).not.toContain('earth');
    expect(planets(8000 * AGO)).toContain('mars');
  });

  it('has a kind for as long as there have been such things, and not only the one that stands for it', () => {
    const u = sky();
    // Betelgeuse is younger than ten million years, and there were such stars in the first generation
    expect(ids(u.kinds('star', -1000 * AGO))).toContain('supergiant');
    expect(ids(u.kinds('star', -13700 * AGO))).toEqual([]);
    expect(ids(u.kinds(['star', 'black-hole'], 2026))).toContain('black-hole');
  });

  it('offers one thing once, by the name that the view is held on', () => {
    const u = sky();
    const holes = ids(u.kinds('black-hole', 2026));
    expect(holes).toEqual(['black-hole', 'sagittarius-a']);
    u.visit(holes[0]!);
    expect(u.state.object).toBe('black-hole');
    // what cannot be held in this universe is not offered
    expect(ids(u.kinds('star', 2026))).not.toContain('white-dwarf');
  });

  it('takes in everything under a tag, and what people have written comes in by itself', () => {
    const u = sky();
    expect(ids(u.kinds('human', 1754))).toContain('benjamin-franklin');
    expect(ids(u.kinds('human', 1600))).not.toContain('benjamin-franklin');
    expect(ids(u.kinds('living-thing', 1754))).toContain('benjamin-franklin');
    const more = make();
    const { source } = more.asset('benjamin-franklin')!;
    const someone = { ...more.asset('benjamin-franklin')!, id: 'someone', source };
    more.add({
      offers: [someone],
      asset: (id) => (id === 'someone' ? someone : undefined),
      where: () => undefined,
    });
    expect(ids(more.kinds('human', 1754))).toContain('someone');
  });

  it('counts an event that is close to the date, and knows the nearest date for the rest', () => {
    const u = sky();
    const date = 1800.5;
    expect(u.kinds('eruption', date)).toEqual([]);
    expect(ids(u.kinds('eruption', date, { within: 20 }))).toEqual(
      expect.arrayContaining(['laki-1783', 'tambora-1815']),
    );
    const near = u.nearest('eruption', date)!;
    expect(u.kinds('eruption', near).length).toBeGreaterThan(0);
    expect(Math.abs(near - date)).toBeLessThan(20);
    expect(u.nearest('planet', 1750)).toBe(1750);
    expect(u.nearest('nothing-of-this-name', 1750)).toBeUndefined();
  });

  it('says since when there has been any, though none that old is here', () => {
    const u = sky();
    expect(u.since('ship')).toBeLessThan(-7000);
    expect(ids(u.kinds('ship', -3000))).toEqual([]);
    expect(u.since('star')).toBeLessThan(-13600 * AGO);
    // of what nobody has dated the first one is as old as the oldest that is here
    expect(u.since('eruption')).toBeCloseTo(u.nearest('eruption', -1e12)!, 3);
    expect(u.since('nothing-of-this-name')).toBeUndefined();
  });

  it('is quick enough to be asked in every frame', () => {
    const u = sky();
    const types = [
      'star',
      'planet',
      'galaxy',
      'black-hole',
      'human',
      'animal',
      'state',
      'city',
      'event',
      'war',
    ];
    for (const t of types) u.kinds(t, 1800);
    const t0 = performance.now();
    for (let i = 0; i < 100; i++) for (const t of types) u.kinds(t, 1700 + i);
    expect((performance.now() - t0) / 100).toBeLessThan(2);
  });
});
