import { things } from '@hkp/chosen';
import { describe, expect, it } from 'vitest';
import { places } from '../src/places.ts';
import { plainPage } from '../src/plain.ts';

describe('a page made from what is written', () => {
  it('tells the life of every place that has one', () => {
    for (const t of things.filter((t) => t.id in places)) {
      const page = plainPage(t.id)!;
      expect(page?.stages?.length, t.id).toBe(t.stages.length);
      expect(page.sources!.length, t.id).toBeGreaterThan(0);
      const dates = page.stages!.map((s) => s.date);
      for (const d of dates) expect(d, t.id).toMatch(/^[A-Z0-9]/);
    }
  });
  it('has a page for the Moon, which has no record', () => {
    expect(plainPage('moon')).toMatchObject({ name: 'The Moon', gloss: 'a rocky moon' });
  });
  it('takes the life of a real thing that is recorded under its own name', () => {
    expect(plainPage('cygnus-x-1')!.stages!.length).toBe(5);
  });
  it('has none for what is not there to be visited', () => {
    expect(plainPage('nothing-of-the-kind')).toBeUndefined();
  });
});
