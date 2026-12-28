import { readdirSync, readFileSync } from 'node:fs';
import { axesAt, type Frame, type Moment, moment, onGlobe, type Vec3 } from '@hkp/contract';
import { describe, expect, it } from 'vitest';
import { into, less, long, unit } from '../src/maths.ts';
import { existed, Frames } from '../src/where/frames.ts';

const folder = new URL('../../../content/frames/', import.meta.url);
const frames = new Frames(
  readdirSync(folder)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(new URL(f, folder), 'utf8')) as Frame),
);
const DEG = 180 / Math.PI;

/** How high something stands above the horizon of a place, and in which direction, in degrees. */
const seenFrom = (body: string, lon: number, lat: number, when: Moment): readonly [number, number] => {
  const globe = frames.get('earth').radii!;
  const here = onGlobe(axesAt(lon, lat)[2], globe, 70);
  const way = unit(less(frames.pose(body, 'earth', when).at, here));
  const [e, n, u] = into(axesAt(lon, lat), way);
  return [Math.asin(u) * DEG, ((Math.atan2(e, n) * DEG + 360) % 360) as number];
};

describe('the frames', () => {
  it('put the Sun where it stood above Cape Sounion', () => {
    // from astropy 8.0.3, without the bending of light in the air
    for (const [when, high, way] of [
      ['2000-01-01 12:00', 25.51, 203.69],
      ['2024-06-21 09:30', 71.434, 135.993],
      ['2024-12-21 15:00', 0.696, 239.215],
      ['1912-04-15 12:00', 54.702, 223.938],
      ['2024-03-20 04:20', -2.227, 88.257],
    ] as const) {
      const [h, w] = seenFrom('sun', 24.02459, 37.650212, moment(when));
      expect(Math.abs(h - high), when).toBeLessThan(0.05);
      expect(Math.abs(w - way), when).toBeLessThan(0.15);
    }
  });

  it('put the Moon in the right part of the sky', () => {
    for (const [when, high, way] of [
      ['2000-01-01 12:00', -1.349, 256.536],
      ['2024-12-21 15:00', -45.554, 348.8],
      ['1912-04-15 12:00', 31.793, 238.123],
    ] as const) {
      const [h, w] = seenFrom('moon', 24.02459, 37.650212, moment(when));
      expect(Math.abs(h - high), when).toBeLessThan(2.5);
      expect(Math.abs(w - way), when).toBeLessThan(4);
    }
  });

  it('keep the seasons with the calendar while the axis of the Earth sways', () => {
    // at noon on the longest day the Sun stands 23.4 degrees north of the equator, in any century
    for (const year of ['2024', '1000', '0001', '-0439', '-2500']) {
      const tilt = (day: string) => {
        const way = unit(frames.pose('sun', 'earth', moment(`${year}-${day} 12:00`)).at);
        return Math.asin(way[2]) * DEG;
      };
      expect(tilt('06-21'), year).toBeGreaterThan(23.3);
      expect(tilt('12-21'), year).toBeLessThan(-23.3);
      expect(Math.abs(tilt('03-20')), year).toBeLessThan(1.6);
    }
  });

  it('go there and back', () => {
    const when = moment('1969-07-20 20:17');
    const there = frames.pose('moon', 'milky-way', when);
    const back = frames.pose('milky-way', 'moon', when);
    expect(there.by).toBe(1);
    const p: Vec3 = [1_737_400, 0, 0];
    const q = frames.pose('moon', 'earth', when);
    const r = frames.pose('earth', 'moon', when);
    // through the frame that both lie in and not through the middle of the universe, so to the micrometre
    const up = (pose: typeof q, v: Vec3): Vec3 => {
      const o = pose.axes;
      return [0, 1, 2].map(
        (k) => pose.at[k]! + pose.by * (o[0][k]! * v[0] + o[1][k]! * v[1] + o[2][k]! * v[2]),
      ) as unknown as Vec3;
    };
    expect(long(less(up(r, up(q, p)), p))).toBeLessThan(1e-5);
    expect(long(back.at)).toBeCloseTo(long(there.at), -10);
    expect(() => frames.pose('moon', 'nowhere', when)).toThrow(/no frame nowhere/);
  });

  it('are as steady four billion years ago as today', () => {
    // a second of the turning Earth, at any age, is 15 seconds of arc
    for (const when of ['2024-06-21 09:30', '3900 Ma'] as const) {
      const a = moment(when);
      const b = { day: a.day, second: a.second + 1 };
      const [x, y] = [a, b].map((m) => frames.pose('earth', 'earth-moon', m).axes[0]);
      const turned = Math.acos(Math.min(1, x![0] * y![0] + x![1] * y![1] + x![2] * y![2])) * DEG * 3600;
      expect(turned / 15.041).toBeCloseTo(1, 4);
    }
  });

  it('have the Moon near the Earth at first, and let it go bit by bit', () => {
    const far = (when: string) => long(frames.pose('moon', 'earth-moon', moment(when)).at) / 6.371e6;
    // where the great impact leaves the lump that becomes the Moon
    const { at } = frames.pose('moon', 'earth-moon', moment('4519 Ma + 14 hours'));
    expect(long(at) / 6.371e6).toBeCloseTo(3.565, 2);
    expect(Math.atan2(at[1], at[0]) * DEG).toBeCloseTo(107, 0);
    expect(Math.abs(at[2]) / 6.371e6).toBeLessThan(0.01);
    // no more than its way round is out of round
    for (const [when, r] of [
      ['4350 Ma', 19],
      ['3200 Ma', 46.45],
      ['1400 Ma', 53.27],
      ['0 Ma', 60.18],
    ] as const)
      expect(Math.abs(far(when) / r - 1), when).toBeLessThan(0.056);
  });

  it('have the Moon show one face to the Earth at any age', () => {
    for (const when of ['2024-12-21 15:00', '-0439-08-01 12:00', '3900 Ma', '4518 Ma']) {
      const way = unit(frames.pose('earth-moon', 'moon', moment(when)).at);
      // it rocks by up to 8 degrees each way
      expect(Math.acos(way[0]) * DEG, when).toBeLessThan(10);
    }
    // and today the face is the one on the maps. Where the Earth stood over it, from Meeus, example 53.a. The pull of the Sun is left out here, which
    // moves it by up to 2 degrees
    const way = unit(frames.pose('earth-moon', 'moon', moment('1992-04-12 00:00')).at);
    expect(Math.abs(Math.atan2(way[1], way[0]) * DEG - -1.23)).toBeLessThan(2.5);
    expect(Math.abs(Math.asin(way[2]) * DEG - 4.2)).toBeLessThan(2);
  });

  it('move the young Moon by seconds as evenly as today', () => {
    const a = moment('4518 Ma');
    const far = [1, 2, 3].map((s) => {
      const [p, q] = [s, s + 1].map(
        (k) => frames.pose('moon', 'earth-moon', { ...a, second: a.second + k }).at,
      );
      return long(less(p!, q!));
    });
    expect(far[0]).toBeGreaterThan(1000);
    expect(far[1]! / far[0]!).toBeCloseTo(1, 3);
    expect(far[2]! / far[0]!).toBeCloseTo(1, 3);
  });

  it('know the star that lights them, and when they were', () => {
    expect(frames.lampOf('moon')?.in).toBe('solar-system');
    expect(frames.lampOf('milky-way')).toBeUndefined();
    expect(existed(frames.get('earth'), moment('4600 Ma'))).toBe(false);
    expect(existed(frames.get('earth'), moment(1900))).toBe(true);
  });
});
