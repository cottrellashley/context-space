import { moment, type Vec3 } from '@hkp/contract';
import { describe, expect, it } from 'vitest';
import { DOTS, Page, SPARE } from '../src/page/page.ts';
import { clipOf, type Room, roomOf, standing } from '../src/where/room.ts';

const EARTH = { id: 'earth', kind: 'globe', radii: [6_378_137, 6_356_752.314_245] } as const;
const SOUNION: Vec3 = [24.02459, 37.650212, 71.28];
const ANGLES = [
  { turn: 0, lift: 45 },
  { turn: -30, lift: 60 },
  { turn: 200, lift: 30 },
];
const seen = (r: Room, p: Vec3): Vec3 => {
  const m = clipOf(r);
  return [0, 1, 2].map(
    (i) => m[i]! * p[0] + m[4 + i]! * p[1] + m[8 + i]! * p[2] + m[12 + i]!,
  ) as unknown as Vec3;
};

describe('the page', () => {
  it('finds the way back from what is seen to where it is', () => {
    for (const angle of ANGLES) {
      const page = new Page(EARTH.radii, angle);
      const [right, ahead] = page.on([SOUNION[0], SOUNION[1]]);
      const [lon, lat] = page.back(right, ahead);
      expect(lon).toBeCloseTo(SOUNION[0], 11);
      expect(lat).toBeCloseTo(SOUNION[1], 11);
    }
  });

  it('shows the same spot at the same dot in a plate and in a view', () => {
    for (const angle of ANGLES) {
      const page = new Page(EARTH.radii, angle);
      const size = [1600, 1000] as const;
      const view = roomOf(
        { in: 'earth', at: SOUNION, across: 40, when: moment(-430), turn: 0, lift: 0 },
        ...[EARTH, angle, size],
      );
      const on = page.seen(view, size);
      const { level } = page.level(on.pixel, 0.02, SOUNION[1]);
      const { i, j } = page.under(on, level);
      // the top of a column that stands some way off the middle
      const spot: Vec3 = [SOUNION[0] - 0.000_04, SOUNION[1] - 0.000_05, 77];
      const [x, y] = seen(view, standing(view, spot).at);
      const [right, ahead] = [on.right + x * on.half[0], on.ahead + y * on.half[1]];
      const n = 2 ** level;
      const place = { level, i: Math.floor(right * n), j: Math.floor(ahead * n) };
      expect(place.i).toBeGreaterThanOrEqual(i);
      expect(place.j).toBeGreaterThanOrEqual(j);
      for (const base of [0, 64]) {
        const room = page.room('earth', place, base);
        const [a, b] = seen(room, standing(room, spot).at);
        const dots = [
          ((a + 1) / 2) * (DOTS + 2 * SPARE) - SPARE,
          ((b + 1) / 2) * (page.rows + 2 * SPARE) - SPARE,
        ] as const;
        expect(dots[0]).toBeCloseTo((right * n - place.i) * DOTS, 1);
        expect(dots[1]).toBeCloseTo((ahead * n - place.j) * page.rows, 1);
      }
      expect(page.touches(place, spot, 0.01)).toBe(true);
      expect(page.touches({ ...place, i: place.i + 2 }, spot, 1)).toBe(false);
    }
  });

  it('goes from one level to the next without a jump, and stops at the finest dot', () => {
    const page = new Page(EARTH.radii, ANGLES[0]!);
    let last: { level: number; much: number } | undefined;
    for (let k = 0; k <= 2000; k++) {
      const pixel = 1e-6 * 2 ** (-k / 100);
      const now = page.level(pixel, 0.02, SOUNION[1]);
      if (last && now.level !== last.level) {
        // the finer one begins at nothing when the coarser one is all there is
        expect(last.much).toBeCloseTo(1, 1);
        expect(now.much).toBeLessThan(0.05);
        expect(now.level).toBe(last.level + 1);
      }
      last = now;
    }
    // 31.7 thousand km round the earth there, halved 21 times, is 512 dots of 2.95 cm
    expect(last?.level).toBe(21);
    expect(last?.much).toBe(1);
  });
});
