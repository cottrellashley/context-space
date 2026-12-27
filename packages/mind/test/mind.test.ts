import { shareOf } from '@hkp/portals';
import { describe, expect, it } from 'vitest';
import { heightAt, heldAt, type Idea, shareAt, yearWords } from '../src/idea.ts';
import { ideas } from '../src/ideas.ts';
import { lay } from '../src/lay.ts';
import { mathematics } from '../src/mathematics.ts';
import { outline } from '../src/outline.ts';

const risen: Idea = {
  id: 'a',
  name: 'A',
  since: 1900,
  share: [
    [1900, 0.1],
    [1950, 0.5],
    [2000, 0],
  ],
};

describe('the state of the mind at a date', () => {
  it('is under the sea before there is a record', () => {
    expect(heightAt(risen, 1800)).toBe(0);
    expect(outline(mathematics, -5000)).toEqual([]);
  });
  it('rises and sinks with how widely an idea is held', () => {
    expect(shareAt(risen, 1925)).toBeCloseTo(0.3);
    expect(heightAt(risen, 1950)).toBeGreaterThan(heightAt(risen, 1980));
    expect(heightAt(risen, 2000)).toBe(0);
  });
  it('has no jump between one year and the next', () => {
    for (let y = 1880; y < 1999; y += 0.25)
      expect(Math.abs(heightAt(risen, y + 0.25) - heightAt(risen, y))).toBeLessThan(0.05);
  });
  it('keeps what mathematics has shown', () => {
    for (const idea of mathematics) expect(heightAt(idea, 2026)).toBeCloseTo(0.46);
  });
  it('knows where an idea was held', () => {
    const pi = mathematics.find((i) => i.id === 'pi-between-two-numbers')!;
    expect(heldAt(pi, -300)).toEqual([]);
    expect(heldAt(pi, 1752).map((h) => h.place)).toEqual(['Syracuse']);
    expect(yearWords(-249)).toBe('250 BC');
  });
});

it('puts every idea in its own place, and the same place each time', () => {
  const spots = [...lay(mathematics).values()];
  expect(spots).toEqual([...lay(mathematics).values()]);
  for (const a of spots)
    for (const b of spots) if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.03);
});

it('counts states as the Earth does', () => {
  for (const id of ['civil-law', 'monarchy', 'democracy'])
    for (const year of [1500, 1805, 1950]) {
      const idea = ideas.find((i) => i.id === id)!;
      expect(shareAt(idea, year)).toBeCloseTo(shareOf(id, year)!.share, 6);
    }
});

it('shows an idea that one city had before any state did', () => {
  const democracy = ideas.find((i) => i.id === 'democracy')!;
  expect(shareAt(democracy, -400)).toBe(0);
  expect(heightAt(democracy, -400)).toBeGreaterThan(0.2);
  for (const idea of ideas)
    for (let y = -2500; y < 2026; y += 1)
      if (Math.abs(heightAt(idea, y + 1) - heightAt(idea, y)) > 0.4)
        throw new Error(`${idea.id} jumps in ${y}`);
});
