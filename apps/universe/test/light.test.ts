import { describe, expect, it } from 'vitest';
import { forenoon, leafed, lightAt, morning, paceAt, turnedBy, waking } from '../src/ground/light.ts';

const HOUR = 1 / 8766;
/** A moment of 2001, from the days of the year that have gone by. */
const at = (day: number): number => 2026 - (2001 + day / 365);

describe('the light on the ground', () => {
  it('has the Sun highest at twelve, and as high as it really gets', () => {
    // at the start of summer it stands 90 - 40 + 23.4 degrees high in Philadelphia
    const noon = lightAt(at(171.5), 40, HOUR / 60).sun[1];
    expect((Math.asin(noon) * 180) / Math.PI).toBeCloseTo(73.4, 0);
    expect(lightAt(at(171.4), 40, HOUR / 60).sun[1]).toBeLessThan(noon);
    expect(lightAt(at(171.6), 40, HOUR / 60).sun[1]).toBeLessThan(noon);
    expect(lightAt(at(171), 40, HOUR / 60).day).toBe(0);
  });
  it('rises in the east, and stands in the south at noon', () => {
    const early = lightAt(at(171.3), 40, HOUR / 60).sun;
    expect(early[0]).toBeGreaterThan(0.5);
    expect(lightAt(at(171.5), 40, HOUR / 60).sun[2]).toBeGreaterThan(0.2);
  });
  it('has a full Moon opposite the Sun', () => {
    // 9 January 2001 at about 20:24
    const { sun, moon } = lightAt(at(8.85), 40, HOUR / 60);
    expect(sun[0] * moon[0] + sun[1] * moon[1] + sun[2] * moon[2]).toBeLessThan(-0.93);
  });
  it('comes from the same side of the world when the ground has turned', () => {
    const l = lightAt(at(171.3), 40, HOUR / 60);
    // an east that points to the south is where the south was
    const { sun, moon, pole } = turnedBy(l, Math.PI / 2);
    expect(sun[0]).toBeCloseTo(l.sun[2]);
    expect(sun[2]).toBeCloseTo(-l.sun[0]);
    expect([sun[1], moon[1], pole[1]]).toEqual([l.sun[1], l.moon[1], l.pole[1]]);
  });
  it('is even when days go by too fast to be told apart', () => {
    expect(lightAt(at(171), 40, 1).day).toBe(1);
  });
});
it('lets time go more slowly the closer one is to the ground', () => {
  let last = Number.POSITIVE_INFINITY;
  for (let h = 3e4; h > 1e-3; h /= 1.5) {
    expect(paceAt(h)).toBeLessThanOrEqual(last);
    last = paceAt(h);
  }
  expect(last * 3.15576e7).toBeCloseTo(1, 1);
});
it('comes down on a morning of the same year', () => {
  expect(Math.floor(2026 - morning(274, 40))).toBe(1752);
  expect(Math.floor(2026 - morning(0, 40))).toBe(2025);
  expect(lightAt(morning(274, 40), 40, HOUR / 60).day).toBe(1);
});
it('makes a morning of a date that does not say an hour, and leaves one that does as it is', () => {
  // the first of March at midnight, and at six in the evening
  expect(waking(at(59), 40)).toBeCloseTo(at(59 + 10 / 24), 6);
  expect(waking(at(59.75), 40)).toBe(at(59.75));
  // a year on its own is a morning in summer, on both halves of the Earth
  expect(waking(274, 40)).toBe(morning(274, 40));
  expect(waking(274, -40)).toBe(morning(274, -40));
  expect(waking(66e6, 40)).toBe(morning(66e6, 40));
  // and today stays today
  expect(waking(0, 40)).toBe(0);
});
it('finds the morning of the same day', () => {
  for (const hour of [0, 0.3, 0.99]) expect(forenoon(at(59 + hour))).toBeCloseTo(at(59 + 10 / 24), 6);
});
it('knows when an oak has leaves', () => {
  const months = [4, 5, 6, 7, 8, 9, 10];
  expect(leafed(months, 0.5, false)[0]).toBe(1);
  expect(leafed(months, 0.05, false)[0]).toBe(0);
  expect(leafed(months, 0.05, true)[0]).toBe(1);
  expect(leafed(months, 0.79, false)[1]).toBeGreaterThan(0.5);
});
