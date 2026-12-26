import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { faultsOf, tiesBetween } from '../src/index.ts';
import { read } from '../src/read.ts';

const knowledge = read(fileURLToPath(new URL('../../../content', import.meta.url)));

describe('the real content', () => {
  const faults = faultsOf(knowledge);
  /** Faults that were there when the checks were written. A list to make shorter, and never longer. */
  const known: string[] = JSON.parse(readFileSync(new URL('known-faults.json', import.meta.url), 'utf8'));

  it('has no faults but the ones that are known', () => {
    expect(faults.filter((fault) => !known.includes(fault))).toEqual([]);
  });

  it('still has every fault in known-faults.json, so take out what has been put right', () => {
    expect(known.filter((fault) => !faults.includes(fault))).toEqual([]);
  });

  it('ties every plate to at least one other', () => {
    const { plates } = knowledge;
    const ties = tiesBetween(knowledge);
    const alone = [...plates.keys()].filter(
      (a) => ![...plates.keys()].some((b) => a !== b && ties.plates(a, b)),
    );
    expect(alone).toEqual([]);
  });
});
