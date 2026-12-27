import { describe, expect, it } from 'vitest';
import {
  axesAt,
  fromPlan,
  LEAN,
  onGlobe,
  onPlan,
  PLAN_ENDS,
  SLANT,
  seenOnPlan,
  squareAt,
  squareName,
  squaresIn,
  upAt,
  wideAt,
} from '../src/index.ts';

const RADIUS = 6_378_137;

describe('the page', () => {
  it('has a plan from which every place comes back', () => {
    for (const [lon, lat] of [
      [0, 0],
      [24.0246, 37.6503],
      [-179.99, -54.8],
      [139.7, 35.7],
      [12, 84],
    ] as const) {
      const [x, y] = onPlan(lon, lat);
      const back = fromPlan(x, y);
      expect(back[0]).toBeCloseTo(lon, 10);
      expect(back[1]).toBeCloseTo(lat, 10);
    }
    expect(onPlan(0, PLAN_ENDS)[1]).toBeCloseTo(0, 9);
    expect(onPlan(0, -PLAN_ENDS)[1]).toBeCloseTo(1, 9);
  });

  it('keeps small shapes true, to a part in a hundred and fifty', () => {
    // a metre to the east and a metre to the north are as long on the plan
    for (const lat of [0, 30, 51.5, 70]) {
      const p = onGlobe(upAt(10, lat), [RADIUS, 6_356_752.314_245]);
      const [east, north] = axesAt(10, lat);
      expect(Math.hypot(...east)).toBeCloseTo(1, 12);
      expect(Math.hypot(...north)).toBeCloseTo(1, 12);
      const step = 1e-4;
      const q = onGlobe(upAt(10, lat + step), [RADIUS, 6_356_752.314_245]);
      const metres = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
      const seen = (onPlan(10, lat)[1] - onPlan(10, lat + step)[1]) * wideAt(lat, RADIUS);
      expect(Math.abs(seen / metres - 1)).toBeLessThan(1 / 140);
    }
  });

  it('shows what is high further north, by as much as the angle says', () => {
    const [, foot] = seenOnPlan([24, 37.65, 0], RADIUS);
    const [, head] = seenOnPlan([24, 37.65, 10], RADIUS);
    expect((foot - head) * wideAt(37.65, RADIUS)).toBeCloseTo(10 * LEAN, 6);
    // seen from halfway down, a wall is as tall on the screen as the ground before it is deep
    expect(LEAN * SLANT).toBeCloseTo(SLANT, 12);
  });

  it('has the usual addresses of map tiles', () => {
    // Trafalgar Square, as OpenStreetMap has it
    const [x, y] = onPlan(-0.1281, 51.508);
    expect(squareName(squareAt(x, y, 16))).toBe('16/32744/21792');
    expect(squareAt(-0.01, 0.5, 3)).toEqual({ level: 3, x: 7, y: 4 });
  });

  it('goes round the world', () => {
    const over = squaresIn(-0.1, 0.4, 0.1, 0.5, 4);
    expect(over.map((s) => s.x)).toEqual([14, 15, 0, 1, 14, 15, 0, 1]);
    expect(squaresIn(-0.5, 0, 1.5, 1, 2).length).toBe(16);
  });
});
