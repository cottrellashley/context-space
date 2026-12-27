import { describe, expect, it } from 'vitest';
import { evidence, LIST, problemsIn } from '../../../tools/chosen/check.ts';
import { amountAt, beforeAt, stageAt, thing, things } from '../src/index.ts';

const SUN = 1.3914e9;

describe('the evidence for the chosen things', () => {
  it.each(Object.entries(evidence()))('%s has nothing wrong with it', (_, file) => {
    expect(problemsIn(file, new Set(LIST))).toEqual([]);
  });
  it('is what was published', () => {
    const ids = Object.values(evidence()).flatMap((f) => f.things.map((t) => t.id));
    expect(new Set(ids).size).toBe(ids.length);
    expect(things.map((t) => t.id).sort()).toEqual(ids.sort());
  });
});

describe('a chosen thing', () => {
  it.each(things.map((t) => [t.id, t] as const))('%s has something to show at every date', (_, t) => {
    for (const { from, to } of t.before) {
      expect(beforeAt(t, from)).toBeDefined();
      expect(beforeAt(t, (from + to) / 2)).toBeDefined();
    }
    for (const s of t.stages) {
      expect(stageAt(t, s.at)?.id).toBe(s.id);
      expect(amountAt(t.amounts.across, s.at)).toBeGreaterThan(0);
    }
    expect(stageAt(t, t.began + 1)).toBeUndefined();
  });
  it('says since when there have been others of its kind', () => {
    const kinds = things.filter((t) => t.since);
    expect(kinds.length).toBe(10);
    for (const t of kinds) expect(t.since!.at).toBeGreaterThanOrEqual(t.began);
    expect(thing('supergiant')!.since!.at).toBeGreaterThan(1.3e10);
    expect(thing('earth')!.since).toBeUndefined();
  });
  it('fills in between what is known', () => {
    const line = {
      between: 'linear',
      keys: [
        [10, 0, 'guess', []],
        [0, 5, 'guess', []],
      ],
    } as const;
    expect(amountAt(line, 4)).toBe(3);
    expect(amountAt(line, 20)).toBe(0);
    expect(amountAt(line, -9)).toBe(5);
    expect(
      amountAt(
        {
          between: 'log',
          keys: [
            [2, 1, 'guess', []],
            [0, 100, 'guess', []],
          ],
        },
        1,
      ),
    ).toBeCloseTo(10);
  });
});

describe('the lives that are known best', () => {
  it('has the Sun swell, shrink, swell again and end as small as the Earth', () => {
    const wide = (ago: number): number => amountAt(thing('sun')!.amounts.across, ago)! / SUN;
    expect(wide(0)).toBeCloseTo(1, 2);
    expect(wide(-7.59e9)).toBeGreaterThan(200);
    expect(wide(-7.6e9)).toBeLessThan(15);
    expect(wide(-7.72715e9)).toBeGreaterThan(150);
    expect(wide(-9e9)).toBeLessThan(0.02);
  });
  it('leaves no surface on a black hole', () => {
    const hole = thing('black-hole')!;
    expect(amountAt(hole.amounts.kelvin!, 60000)).toBeGreaterThan(1e5);
    expect(amountAt(hole.amounts.kelvin!, 100)).toBeNull();
  });
});
