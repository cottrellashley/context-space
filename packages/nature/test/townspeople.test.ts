import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import type { Living } from '../src/index.ts';

const livings: Living[] = JSON.parse(
  readFileSync(new URL('../src/data/livings.json', import.meta.url), 'utf8'),
);
/** Everything that a town of a region holds in a year. */
function townOf(region: string, year: number): string[] {
  const [town, ...more] = livings.filter(
    (l) => l.way === 'cities' && l.regions.includes(region) && l.from <= year && year < l.to,
  );
  expect(more).toEqual([]);
  return town!.patches
    .flatMap((p) => p.holds)
    .filter((h) => (h.from ?? year) <= year && year < (h.to ?? year + 1))
    .filter((h) => (!h.only || h.only.includes(region)) && !h.not?.includes(region))
    .map((h) => h.kind);
}

it('puts the people of the time into the towns round the Mediterranean', () => {
  const byzantine = townOf('Turkey', 1000);
  expect(byzantine).toContain('townsperson-byzantine');
  expect(byzantine).not.toContain('townsperson-islamic');
  expect(byzantine).not.toContain('mosque-town');
  expect(townOf('Turkey', 1600)).toContain('mosque-town');
  // Cordoba, and the Christians and Muslims of the Levant and Egypt
  expect(townOf('Spain and Portugal', 950)).toEqual(
    expect.arrayContaining(['townsperson-islamic', 'townsperson-medieval', 'mosque-town']),
  );
  expect(townOf('Spain and Portugal', 1600)).not.toContain('townsperson-islamic');
  for (const region of ['Syria, Cyprus, and the Levant', 'Egypt'])
    expect(townOf(region, 900)).toEqual(
      expect.arrayContaining(['townsperson-islamic', 'townsperson-christian-east', 'church-domed-east']),
    );
});
