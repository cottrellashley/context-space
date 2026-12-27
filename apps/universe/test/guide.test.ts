import { type Card, troublesWith } from '@hkp/guide';
import { describe, expect, it } from 'vitest';
import { isTalk } from '../server/guide.ts';
import { vehicleOf } from '../src/ground/vehicles.ts';
import { example } from '../src/guide/example.ts';
import { UniverseStage } from '../src/guide/stage.ts';
import { records, universe } from '../src/universe.ts';

/** The ground is only drawn in a browser, so here it says what the tables would. */
const kinds = ['townsperson-1800s', 'modern-car', 'factory-chimney-1800s'];
const land = {
  kinds: async () =>
    kinds.map((id) => ({
      kind: { id, name: id, say: '', wide: [1, 2] },
      look: { shape: id.startsWith('town') ? 'person' : id.startsWith('factory') ? 'house' : undefined },
    })),
};
let drawn = 0;
const stage = new UniverseStage({
  land: land as never,
  heading: () => ({ name: 'The Earth', say: '' }),
  busy: false,
  moving: false,
  get drawn() {
    return drawn++;
  },
  day: (year) => year,
});

describe('the universe as a stage', () => {
  it('says what the reader has before them', () => {
    const sight = stage.look();
    expect(sight).toMatchObject({ object: universe.state.object, name: 'The Earth' });
    expect(JSON.stringify(sight).length).toBeLessThan(6000);
  });
  it('finds records and opens them with their sources', () => {
    expect(stage.find('Model T').map((b) => b.id)).toContain('ford-model-t');
    const card = stage.read('ford-model-t')!;
    expect(card.sources.length).toBeGreaterThan(0);
    expect(card.stays[0]).toMatchObject({ at: [-83.066, 42.368], title: 'Piquette Avenue, Detroit' });
    expect(stage.read('atlantis')).toBeUndefined();
  });
  it('knows where on the ground a record is', () =>
    expect(stage.ground({ to: 'moving-assembly-line', year: 1913.77 })).toEqual([-83.099, 42.41]));
  it('goes where it is told, and leaves the clock standing', async () => {
    await stage.go({ at: [-83.1, 42.4], across: 1e5, year: 1913.77 });
    expect(universe.state).toMatchObject({ object: 'earth', running: false });
    expect(stage.leads).toBe(false);
  });
  it('draws an early car open and a later one closed', () => {
    expect(vehicleOf('modern-car', 1913)?.name).toBe('open-car');
    expect(vehicleOf('modern-car', 1990)?.name).toBe('closed-car');
    expect(vehicleOf('townsperson-1800s', 1913)).toBeUndefined();
  });
});

it('has an example that keeps its own rules', async () => {
  const read = new Map<string, Card>(
    records.all.flatMap(({ id }): [string, Card][] =>
      example.scenes.some((s) => s.from?.includes(id)) ? [[id, stage.read(id)!]] : [],
    ),
  );
  expect(await troublesWith(example, stage, read)).toEqual([]);
});

describe('what the server lets through', () => {
  const user = { role: 'user', content: [{ type: 'text', text: '?' }] };
  const guide = { role: 'assistant', content: [{ type: 'text', text: '!' }] };
  it('takes a conversation', () => expect(isTalk([user, guide, user])).toBe(true));
  it.each([
    ['nothing', undefined],
    ['an empty one', []],
    ['one that ends with the guide', [user, guide]],
    ['one with a voice of its own', [{ ...user, role: 'system' }]],
    ['a picture', [{ role: 'user', content: [{ type: 'image' }] }]],
    ['one that never ends', Array.from({ length: 121 }, (_, i) => (i % 2 ? guide : user))],
  ])('refuses %s', (_, talk) => expect(isTalk(talk)).toBe(false));
});
