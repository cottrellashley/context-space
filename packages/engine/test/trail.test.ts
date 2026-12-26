import { describe, expect, it } from 'vitest';
import { Trail } from '../src/hand/trail.ts';

describe('how fast a hand was going', () => {
  /** A hand that goes at one speed for so long, and is heard of every few milliseconds. */
  const moved = (speed: number, ms: number, every: number, trail = new Trail(), from = 0): Trail => {
    if (from === 0) trail.begin(0, 0, 0);
    for (let t = every; t <= ms; t += every) trail.add(from + t, (speed * t) / 1000, 0);
    return trail;
  };

  it('is its speed, however often the browser says where it is', () => {
    for (const every of [4, 8, 16, 33, 100]) {
      expect(moved(1200, 400, every).speed(400 - (400 % every)).x).toBeCloseTo(1200, 6);
    }
  });

  it('is less when it slows before it lets go, and nothing when it has stopped', () => {
    const trail = moved(1200, 400, 8);
    expect(trail.speed(400).x).toBeCloseTo(1200, 6);
    expect(trail.speed(445).x).toBeCloseTo(600, 0);
    expect(trail.speed(500).x).toBe(0);
  });

  it('is the way it went last, and not the way it came', () => {
    const trail = new Trail();
    trail.begin(0, 0, 0);
    for (let t = 8; t <= 200; t += 8) trail.add(t, t, 0);
    for (let t = 208; t <= 312; t += 8) trail.add(t, 200 - (t - 200) * 2, 0);
    expect(trail.speed(312).x).toBeCloseTo(-2000, 6);
  });

  it('is nothing for a hand that has only just come down', () => {
    const trail = new Trail();
    trail.begin(0, 0, 0);
    expect(trail.speed(0)).toEqual({ x: 0, y: 0, z: 0 });
    trail.add(4, 30, 0);
    expect(trail.speed(4).x).toBe(0);
  });
});
