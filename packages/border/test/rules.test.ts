import { describe, expect, it } from 'vitest';
import { left, Orbit, ruleSpots, rules, Threads, TRUE } from '../src/rules.ts';

const run = (n: number, step: () => void): void => {
  for (let i = 0; i < n; i++) step();
};
describe('the rules', () => {
  it('leaves a quarter at twice the distance', () => expect(left(2, TRUE.power)).toBe(0.25));
  it('each lead up to a wider one that is there', () => {
    for (const r of rules) if (r.of) expect(rules.some((x) => x.id === r.of)).toBe(true);
    expect(new Set(ruleSpots.map((s) => `${s.x} ${s.y}`)).size).toBeGreaterThanOrEqual(rules.length);
  });
  it('makes the threads stand up with charge, and lie down without', () => {
    const t = new Threads();
    run(400, () => t.step(0.016, TRUE));
    const up = t.stands;
    expect(up).toBeGreaterThan(0.3);
    run(400, () => t.step(0.016, { ...TRUE, charge: 0 }));
    expect(t.stands).toBeLessThan(up / 5);
  });
  it('closes the path of a moon only when the power is 2', () => {
    // the furthest point of each turn stays in the same direction if the path closes
    const drift = (power: number): number => {
      const o = new Orbit();
      const far: number[] = [];
      let [a, b] = [0, 0];
      run(6000, () => {
        o.step(0.016, { power, charge: 0 });
        const r = Math.hypot(...o.at);
        if (b > a && b > r) far.push(Math.atan2(o.at[1], o.at[0]));
        [a, b] = [b, r];
      });
      return Math.max(...far.slice(0, 3).map((x) => Math.abs(x)));
    };
    expect(drift(2)).toBeLessThan(0.06);
    expect(drift(1.6)).toBeGreaterThan(0.3);
  });
});
