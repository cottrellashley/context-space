import { readFileSync } from 'node:fs';
import { aboutY, long, turned, type Vec } from '@hkp/solid';
import { describe, expect, it } from 'vitest';
import { comets, disc, EDGE, type Galaxies, grown, orders, type Stars, way } from '../src/around.ts';
import { back } from '../src/eye.ts';
import { galactic, ofSun, PLANETS, places, planetAt, SUN_AT } from '../src/places.ts';

const read = <T>(name: string): T =>
  JSON.parse(
    readFileSync(
      new URL(`../../../packages/assets/src/universe/data/around/${name}.json`, import.meta.url),
      'utf8',
    ),
  ) as T;
const galaxies = read<Galaxies>('galaxies');
const stars = read<Stars>('stars');
const D = Math.PI / 180;
const farther = (away: number): number => 10 ** (away / 1000);
/** Those within some degrees of a place on the sky, in degrees. */
const around = (
  t: { l: readonly number[]; b: readonly number[] },
  unit: number,
  at: Vec,
  wide: number,
): number[] =>
  t.l.flatMap((l, i) => {
    const p = way(l / unit, t.b[i]! / unit);
    return p[0] * at[0] + p[1] * at[1] + p[2] * at[2] > Math.cos(wide * D) ? [i] : [];
  });

describe('the tables of what lies round us', () => {
  it('have about as many for each step of distance, the nearest first', () => {
    for (const [t, more] of [
      [galaxies, 1],
      [stars, 40],
    ] as const) {
      const step = t.away.map((a) => Math.floor((a / 1000) * (Math.LN10 / Math.log(t.step)) + 1e-6));
      expect(step.every((s, i) => i === 0 || s >= step[i - 1]!)).toBe(true);
      const order = orders(t.away, t.each, t.step);
      expect(Math.min(...order)).toBeGreaterThan(0);
      // more of a step are kept only where they can be seen from here
      expect(Math.max(...order)).toBeLessThanOrEqual(more);
      expect(order.every((o, i) => i === 0 || step[i] !== step[i - 1] || o > order[i - 1]!)).toBe(true);
    }
  });
  it('are whole, with a shape for the nearer galaxies and a thread for the others', () => {
    const near = galaxies.wide.length;
    expect(galaxies.l.length).toBeGreaterThan(13000);
    for (const t of [galaxies.bright, galaxies.poleL, galaxies.poleB]) expect(t.length).toBe(near);
    for (const t of [galaxies.long, galaxies.alongL, galaxies.alongB])
      expect(t.length).toBe(galaxies.l.length - near);
    for (const t of [galaxies.b, galaxies.away, galaxies.kind]) expect(t.length).toBe(galaxies.l.length);
    for (const t of [stars.b, stars.away, stars.bright, stars.heat]) expect(t.length).toBe(stars.l.length);
    expect(galaxies.kind.every((k) => k >= 0 && k <= 5)).toBe(true);
    expect(farther(galaxies.away[near - 1]!)).toBeLessThan(76);
    expect(farther(galaxies.away.at(-1)!)).toBeLessThan(330);
  });
  it('have Andromeda and the Virgo cluster where they are', () => {
    const [andromeda] = around(galaxies, 10, way(121.17, -21.57), 0.2).filter((i) => galaxies.wide[i]! > 100);
    expect(farther(galaxies.away[andromeda!]!)).toBeCloseTo(0.78, 1);
    expect([2, 3]).toContain(galaxies.kind[andromeda!]);
    const virgo = around(galaxies, 10, way(283.8, 74.5), 6).filter((i) => {
      const far = farther(galaxies.away[i]!);
      return far > 14 && far < 19;
    });
    expect(virgo.length).toBeGreaterThan(80);
  });
  it('have Sirius and Betelgeuse where they are', () => {
    const [sirius] = around(stars, 100, way(227.23, -8.89), 0.1).filter((i) => stars.bright[i]! < 20);
    expect(farther(stars.away[sirius!]!)).toBeCloseTo(2.64, 1);
    const [red] = around(stars, 100, way(199.79, -8.96), 0.1).filter((i) => stars.bright[i]! < -40);
    expect(farther(stars.away[red!]!)).toBeGreaterThan(100);
    expect(stars.heat[red!]!).toBeGreaterThan(55);
  });
});

describe('what is grown round us', () => {
  it('is always the same', () => {
    for (const make of [grown, disc, comets]) expect(make()).toEqual(make());
  });
  it('lies between what is measured and the edge of what can be seen', () => {
    const g = grown();
    const far: number[] = [];
    for (let i = 0; i < g.length; i += 10) far.push(Math.hypot(g[i]!, g[i + 1]!, g[i + 2]!));
    expect(Math.min(...far.slice(0, 1000))).toBeGreaterThan(250);
    expect(far.reduce((a, b) => Math.max(a, b))).toBeLessThan(EDGE * 1.06);
  });
});

describe('directions among the stars', () => {
  it('put the Sun over the right part of the Earth in each season', () => {
    const over = (day: number): number => {
      const p = planetAt(2, (26 + day / 365.25) / PLANETS[2]![5]);
      const s: Vec = [-p[0] / long(p), -p[1] / long(p), -p[2] / long(p)];
      return Math.asin(turned(back(places.earth.frame), turned(places.sun.frame, s))[1]) / D;
    };
    // the days of the year of the equinoxes and the solstices of 2026
    for (const [day, lat] of [
      [78.6, 0],
      [171.3, 23.44],
      [265, 0],
      [354.8, -23.44],
    ] as const)
      expect(over(day), `day ${day}`).toBeCloseTo(lat, -0.3);
  });
  it('put the middle of the Galaxy where the Sun goes round it', () => {
    const sun = ofSun(SUN_AT);
    const inward = turned(galactic(sun), [1, 0, 0]);
    expect((inward[0] * sun[0] + inward[1] * sun[1] + inward[2] * sun[2]) / long(sun)).toBeCloseTo(-1, 9);
    // north of the Galaxy is up
    expect(turned(galactic(sun), [0, 0, 1])[1]).toBeCloseTo(1, 9);
    expect(turned(aboutY(1), [0, 1, 0])[1]).toBe(1);
  });
});
