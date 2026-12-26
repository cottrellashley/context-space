import { library } from '@hkp/assets';
import { difference, shoot } from '@hkp/engine/testing';
import { describe, expect, it } from 'vitest';
import { HYDROGEN_BALL, HYDROGENS, OXYGEN, OXYGEN_BALL } from '../_shared/water/parts.ts';
import { bondsAt } from './bonds.ts';
import { APART, atoms, crowd, crowdAt, SIZE } from './crowd.ts';
import { drop, OPENS } from './facts.ts';
import { depth, HEIGHT, SIDE } from './shape.ts';

/** Some of them soon after another, and some a long time later. */
const MOMENTS = [0, 0.4, 7, 63, 200, 544, 1801, 40_000];

describe('drop', () => {
  it('has the one shape in which the pull of its surface holds up what hangs below', () => {
    // water at 20 degrees: how hard its surface pulls, in newtons for each metre, and what a cubic metre of it weighs
    const [pull, weight] = [0.07275, 998.2 * 9.80665];
    const side = SIDE.map(([x, y]) => [x * HEIGHT, (0.5 - y) * HEIGHT] as const);
    const slope = (i: number): number =>
      Math.atan2(side[i + 1]![1] - side[i]![1], side[i + 1]![0] - side[i]![0]);
    const pressures = side.slice(20, -2).map(([x, high], k) => {
      const i = k + 20;
      const long = Math.hypot(side[i + 1]![0] - side[i - 1]![0], side[i + 1]![1] - side[i - 1]![1]) / 2;
      const bent = (slope(i) - slope(i - 1)) / long + Math.sin((slope(i) + slope(i - 1)) / 2) / x;
      return pull * bent + weight * high;
    });
    const usual = pressures[0]!;
    for (const pressure of pressures) expect(pressure / usual).toBeCloseTo(1, 2);
  });

  it('is as tall as it says', () => {
    expect(HEIGHT / (drop.place.size as number)).toBeCloseTo(1, 1);
  });

  it('keeps every atom in the water, and no two molecules in one place', () => {
    for (const seconds of MOMENTS) {
      const { places } = crowdAt(seconds);
      for (const [atom, ball] of [
        [OXYGEN, OXYGEN_BALL],
        [HYDROGENS[0], HYDROGEN_BALL],
        [HYDROGENS[1], HYDROGEN_BALL],
      ] as const) {
        for (const [x, y] of atoms(places, atom)) {
          expect(depth(x, y)).toBeGreaterThan(atom.size * ball * SIZE);
        }
      }
      const oxygens = atoms(places, OXYGEN);
      const near = oxygens.flatMap(([x, y], i) =>
        oxygens.slice(0, i).map(([u, v]) => Math.hypot(x - u, y - v)),
      );
      expect(Math.min(...near)).toBeGreaterThan(OXYGEN.size * SIZE);
    }
  });

  it('is the same at the same moment, whatever was asked for in between', () => {
    const first = [...crowdAt(12.5).places];
    crowdAt(700);
    expect([...crowdAt(12.5).places]).toEqual(first);
  });

  it('holds on and lets go: nearly every hydrogen to one oxygen, and not to the same one for good', () => {
    const held = (seconds: number): Map<string, string> => {
      const { places } = crowdAt(seconds);
      const names = new Map(
        [OXYGEN, ...HYDROGENS].flatMap((atom, kind) =>
          atoms(places, atom).map((at, i) => [`${at}`, `${kind}:${i}`]),
        ),
      );
      return new Map(
        bondsAt(seconds)
          .filter(({ holds }) => holds > 0.25)
          .map(({ from, to }) => [names.get(`${from}`)!, names.get(`${to}`)!]),
      );
    };
    const now = held(20);
    // each has two hydrogens
    expect(now.size / crowd().length).toBeGreaterThan(1.4);
    expect(now.size / crowd().length).toBeLessThan(1.8);
    const later = held(140);
    const changed = [...now].filter(([hydrogen, oxygen]) => later.get(hydrogen) !== oxygen).length;
    expect(changed / now.size).toBeGreaterThan(0.1);
  });

  it('lies as close as water does', () => {
    // each molecule and its nearest neighbour: 2.8e-10 metres is the usual way from one oxygen to the next
    const oxygens = atoms(crowdAt(0).places, OXYGEN);
    const nearest = oxygens.map(([x, y], i) =>
      Math.min(...oxygens.filter((_, j) => j !== i).map(([u, v]) => Math.hypot(x - u, y - v))),
    );
    const usual = nearest.sort((a, b) => a - b)[nearest.length >> 1]!;
    expect(usual / APART).toBeGreaterThan(0.85);
    expect(usual / APART).toBeLessThan(1.15);
  });

  it('gives over to its molecules without a jump', async () => {
    const all = library();
    const whole = await all.load('drop');
    await all.load('water-molecule');
    const at = (px: number) => shoot(whole, { px, seconds: 3, dpr: 0.5 }, all);
    expect(difference(await at(OPENS - 1e-6), await at(OPENS))).toBeLessThan(5e-5);
  });
});
