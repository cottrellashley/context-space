import { moment, seenOnPlan, type Vec3, type View } from '@hkp/contract';
import { describe, expect, it } from 'vitest';
import { long, posed } from '../src/maths.ts';
import { clipOf, flatness, type Room, roomOf, standing } from '../src/where/room.ts';

const EARTH = { id: 'earth', kind: 'globe', radii: [6_378_137, 6_356_752.314_245] } as const;
const ANGLE = { turn: 0, lift: 45 };
const SIZE = [1600, 900] as const;
const view = (across: number, more: Partial<View> = {}): View => ({
  ...{ in: 'earth', at: [24.02459, 37.650212, 0], across, when: moment(-430), turn: 0, lift: 90 },
  ...more,
});
/** Where a point of the room is on the screen: x and y from -1 to 1, and its depth. */
const seen = (r: Room, p: Vec3): Vec3 => {
  const m = clipOf(r);
  const [x, y, z, w] = [0, 1, 2, 3].map(
    (i) => m[i]! * p[0] + m[4 + i]! * p[1] + m[8 + i]! * p[2] + m[12 + i]!,
  );
  return [x! / w!, y! / w!, z! / w!];
};

describe('the room', () => {
  it('fits a ball as wide as the view into the shorter side', () => {
    for (const across of [1e7, 300_000, 60]) {
      const r = roomOf(view(across), EARTH, ANGLE, SIZE);
      // the edge of a ball, as the eye sees it, lies where the line of sight only touches it
      const c = Math.sqrt(1 - (r.near / 2) ** 2);
      const rim: Vec3 = [0, 1, 2].map(
        (k) => 0.5 * (r.up[k]! * c - r.toward[k]! * (r.near / 2)),
      ) as unknown as Vec3;
      expect(seen(r, rim)[1]).toBeCloseTo(1, 6);
    }
  });

  it('is a ball that can be turned far out, and a page with one angle near the ground', () => {
    const far = roomOf(view(2e6, { turn: 70, lift: 20 }), EARTH, ANGLE, SIZE);
    expect(far.flat).toBe(0);
    expect(far.toward[2]).toBeCloseTo(-Math.sin((20 * Math.PI) / 180), 9);
    const near = roomOf(view(500, { turn: 70, lift: 20 }), EARTH, ANGLE, SIZE);
    expect(near.flat).toBe(1);
    expect(near.near).toBe(0);
    expect(near.toward[0]).toBeCloseTo(0, 12);
    expect(near.toward[2]).toBeCloseTo(-Math.SQRT1_2, 9);
  });

  it('goes from one to the other without a jump', () => {
    // a town 40 km away moves by little on the screen for each hundredth of the way
    let last: Vec3 | undefined;
    for (let k = 0; k <= 400; k++) {
      const across = 2e6 * (5e4 / 2e6) ** (k / 400);
      const r = roomOf(view(across, { turn: 60, lift: 80 }), EARTH, ANGLE, SIZE);
      const p = seen(r, standing(r, [24.02459, 37.650212 + across / 1.2e6, 0]).at);
      if (last) expect(Math.hypot(p[0] - last[0], p[1] - last[1])).toBeLessThan(0.02);
      last = p;
    }
    expect(flatness(6_378_137 / 6.4, 6_378_137)).toBeCloseTo(0, 9);
    expect(flatness(6_378_137 / 64, 6_378_137)).toBeCloseTo(1, 9);
  });

  it('shows on the page what the plan says', () => {
    const r = roomOf(view(2000), EARTH, ANGLE, SIZE);
    for (const at of [
      [24.02459, 37.650212, 0],
      [24.03, 37.655, 40],
      [24.02, 37.647, 250],
    ] as const) {
      const p = seen(r, standing(r, at).at);
      const [x, y] = seenOnPlan(at, EARTH.radii[0], ANGLE);
      const [x0, y0] = r.globe!.plan;
      const k = r.globe!.wide / 2000;
      expect(p[0]).toBeCloseTo((x - x0) * k * r.wide, 5);
      expect(p[1]).toBeCloseTo((y0 - y) * k * r.high * Math.SQRT1_2, 5);
    }
  });

  it('sorts what is near before what is far, from a pebble to a star', () => {
    const r = roomOf(view(2e7), EARTH, ANGLE, SIZE);
    const along = (d: number): Vec3 => [r.toward[0] * d, r.toward[1] * d, r.toward[2] * d];
    const deep = [-1.6, -1, 0, 1, 1e3, 1e9].map((d) => seen(r, along(d))[2]);
    for (let i = 1; i < deep.length; i++) expect(deep[i]).toBeLessThan(deep[i - 1]!);
    expect(deep[0]).toBeLessThanOrEqual(1);
    expect(deep.at(-1)).toBeGreaterThan(0);
  });

  it('keeps things upright and true to size on the page', () => {
    const r = roomOf(view(100), EARTH, ANGLE, SIZE);
    const p = standing(r, [24.02459, 37.650212, 0], 90);
    // turned a quarter from north, its own y looks east
    expect(long([p.axes[1][0] - 1, p.axes[1][1], p.axes[1][2]])).toBeLessThan(1e-9);
    expect(posed(p, [0, 0, 10])[2]).toBeCloseTo(0.1, 9);
  });
});
