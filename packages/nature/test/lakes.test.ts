import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type CoastMap, type CoastSquare, coastAt, dated, dropOf, type Lake, waterIn } from '../src/index.ts';

const at = (name: string) => new URL(`../src/data/${name}`, import.meta.url);
const read = (name: string) => JSON.parse(readFileSync(at(`${name}.json`), 'utf8'));
const map: CoastMap = read('coasts');
const lakes: Lake[] = read('lakes');
const all = new Map<string, CoastSquare>(
  readdirSync(at('coasts'))
    .filter((f) => f.endsWith('.json'))
    .map((f) => [f.slice(0, -5), read(`coasts/${f.slice(0, -5)}`)]),
);
const squareAt = (lon: number, lat: number): CoastSquare =>
  all.get(`${Math.floor((90 - lat) / map.cell)}-${Math.floor((lon + 180) / map.cell)}`)!;
const water = (lon: number, lat: number, year = 2000) => {
  const square = squareAt(lon, lat);
  return waterIn(square, coastAt(map, square, lon, lat), lakes, [lon, lat], year);
};

describe('a lake with a name', () => {
  it('is known by its outline in every square that it is in, and no other lake is taken for it', () => {
    for (const lake of lakes) {
      const own = squareAt(...lake.at);
      const [size, shore] = own.lakes[(coastAt(map, own, ...lake.at) >> 1) - 1]!;
      for (const [name, square] of all)
        for (const one of square.lakes) {
          // one with a box is told from others by that
          if (lake.box) continue;
          const same = one[0] === size && one[1].join() === shore.join();
          const [found] = dated({ ...square, lakes: [one] }, [{ ...lake, made: 1000 }]).lakes;
          expect(!!found![2], `${lake.name} in ${name}`).toBe(same);
        }
    }
  });
  it('is found at a spot in it', () => {
    for (const lake of lakes) expect(water(...lake.at, lake.made ?? 1900)?.lake?.name).toBe(lake.name);
    expect(water(-87.5, 42)?.lake?.name).toBe('Lake Michigan');
    expect(water(-87.5, 42)?.size).toBeUndefined();
    expect(water(50, 42)).toMatchObject({ size: 397052, lake: { water: 'salt' } });
  });
  it('comes with its dam if it is a reservoir, and was always there if a dam only raised it', () => {
    const spots = {
      ...{ 'Lake Kariba': [28.0, -17.0, 1959], 'Bratsk Reservoir': [101.86, 55.934, 1964] },
      ...{ 'Lake Mead': [-114.755, 36.082, 1935], 'Lake Powell': [-111.251, 37.076, 1963] },
      'Lake Argyle': [128.797, -16.306, 1972],
    } as const;
    for (const [name, [lon, lat, made]] of Object.entries(spots)) {
      expect(water(lon, lat, 100), name).toBeUndefined();
      expect(water(lon, lat, made - 1), name).toBeUndefined();
      expect(water(lon, lat, made)?.lake?.name, name).toBe(name);
    }
    for (const [lon, lat] of [
      [33, -1],
      [6.57, 46.46],
      [84.0, 48.0],
      [107.7, 53.5],
      [-78, 43.6],
    ] as const)
      expect(water(lon, lat, 100)).toBeDefined();
  });
  it('has a drop of its own water, by how much salt was measured in it', () => {
    const drop = (name: string) => dropOf(lakes.find((l) => l.name === name));
    expect(drop('Dead Sea')).toBe('brine');
    expect(drop('Great Salt Lake')).toBe('brine');
    expect(drop('Caspian Sea')).toBe('salt-lake-water');
    // somebody says that it is salt, but not how much
    expect(drop('Lake Chany')).toBe('salt-lake-water');
    expect(drop('Lake Superior')).toBe('water');
    expect(dropOf(undefined)).toBe('water');
  });
  it('is only there from the year in which people made it until it was gone', () => {
    const [nasser, dnieper] = [
      [32.77, 23.14],
      [35.18, 47.56],
    ] as const;
    expect(water(...nasser, 1752)).toBeUndefined();
    expect(water(...nasser, 1980)?.lake?.name).toBe('Lake Nasser');
    expect([1950, 1990, 2024].map((year) => !!water(...dnieper, year))).toEqual([false, true, false]);
    // the next one up the river has the same outline
    expect([1950, 1990, 2024].map((year) => !!water(35.2, 48.55, year))).toEqual([true, true, true]);
  });
});

it('a lake without a name still has a size', () => {
  const [name, square] = [...all].find(([, s]) => s.lakes.length > 40)!;
  const own = square.lakes.findIndex(([size]) => !lakes.some((l) => l.size === size));
  const found = waterIn(square, (own + 1) * 2 + 1, lakes, [0, 0], 1900);
  expect(found, name).toEqual({ size: square.lakes[own]![0] });
});
