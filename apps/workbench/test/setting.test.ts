import { describe, expect, it } from 'vitest';
import { groundFor } from '../src/asset/fit.ts';
import { type Measure, type Place, type Sort, set } from '../src/library/setting.ts';

/** A drawing of some shape, with a name of some width. Every seventh name is long. */
const sorts: Sort[] = Array.from({ length: 40 }, (_, i) => {
  const [wide, tall] = [0.3 + ((i * 7) % 11) / 10, 0.6 + ((i * 5) % 7) / 10];
  const name = i % 7 === 3 ? { one: 190, two: 104 } : { one: 40 + ((i * 13) % 60), two: 40 };
  return { bounds: [-wide / 2, wide / 2, -tall / 2, tall / 2], name };
});
const phone: Measure = { width: 350, unit: 88, gap: 18, under: 50, second: 18 };

/** The places on each line, from left to right. */
const linesOf = (places: readonly Place[]): Place[][] =>
  [...new Set(places.map((place) => place.foot))].map((foot) =>
    places.filter((place) => place.foot === foot),
  );
const end = (place: Place): number => place.x + place.width;

describe('setting drawings on a page', () => {
  it('fills every line but the last, with as much left over at one end as at the other', () => {
    const lines = linesOf(set(sorts, phone).places);
    expect(lines.length).toBeGreaterThan(8);
    for (const line of lines.slice(0, -1)) {
      const [left, right] = [line[0]!.x, phone.width - end(line.at(-1)!)];
      expect(left).toBeGreaterThanOrEqual(0);
      expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
    }
  });

  it('leaves room between one and the next, and keeps their order', () => {
    const { places } = set(sorts, phone);
    expect(places).toHaveLength(sorts.length);
    for (const line of linesOf(places)) {
      for (let i = 1; i < line.length; i++) {
        expect(line[i]!.x - end(line[i - 1]!)).toBeGreaterThanOrEqual(phone.gap - 1);
      }
    }
  });

  it('sets a long name in two lines where there is little room, and in one where there is enough', () => {
    const long = sorts.map(({ name }) => name.one > 150);
    expect(set(sorts, phone).places.map((place) => place.broken)).toEqual(long);
    const desk = set(sorts, { ...phone, width: 1200, unit: 150 });
    expect(desk.places.some((place) => place.broken)).toBe(false);
  });

  it('begins beside the title for as long as that goes on', () => {
    const corner = { width: 370, height: 180 };
    const lines = linesOf(set(sorts, { ...phone, width: 1200, gap: 34, corner }).places);
    expect(lines[0]![0]!.x).toBeGreaterThanOrEqual(corner.width);
    expect(lines.at(-2)![0]!.x).toBeLessThan(40);
  });

  it('makes nothing much larger than the rest, however far it reaches', () => {
    const name = { one: 60, two: 60 };
    const [snake, cloud, usual] = set(
      [
        { bounds: [-5, 5, -0.5, 0.5], name },
        { bounds: [-2.65, 2.65, -2.65, 2.65], name },
        { bounds: [-0.5, 0.5, -0.5, 0.5], name },
      ],
      { ...phone, width: 1200 },
    ).places;
    expect(snake!.width).toBeLessThan(2 * usual!.width);
    expect(cloud!.width).toBeLessThan(1.3 * usual!.width);
  });

  it('lets nothing be wider than the page', () => {
    const bounds = [-0.9, 0.9, -0.4, 0.4] as const;
    const [narrow] = set([{ bounds, name: { one: 300, two: 180 } }], { ...phone, width: 120 }).places;
    expect(narrow!.width).toBe(120);
    expect(narrow!.px * 1.8).toBeCloseTo(120);
  });
});

describe('the ground of a picture', () => {
  it('has its middle in the middle of the room, and covers the screen', () => {
    const screen = { width: 390, height: 664 };
    const room = { left: 20, top: 120, width: 350, height: 300 };
    const { left, top, width, height } = groundFor(room, screen);
    expect([left + width / 2, top + height / 2]).toEqual([195, 270]);
    expect(Math.max(left, top)).toBeLessThanOrEqual(0);
    expect(left + width).toBeGreaterThanOrEqual(screen.width);
    expect(top + height).toBeGreaterThanOrEqual(screen.height);
  });
});
