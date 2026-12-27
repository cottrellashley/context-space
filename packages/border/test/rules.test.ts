import { describe, expect, it } from 'vitest';
import { Cloud, inCircle, left, Orbit, round, ruleSpots, rules, Threads, TRUE } from '../src/rules.ts';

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
  it('finds an electron most often at the nearest distance of the rule', () => {
    const many = Array.from({ length: 40000 }, () => Cloud.far());
    // the average is one and a half times the likeliest
    expect(many.reduce((a, b) => a + b, 0) / many.length).toBeCloseTo(0.26 * 1.5, 2);
  });
  it('has pi between the two shapes, however many sides they have', () => {
    for (const n of [3, 6, 96]) {
      expect(round(n)[0]).toBeLessThan(Math.PI);
      expect(round(n)[1]).toBeGreaterThan(Math.PI);
    }
    expect(round(96)[0]).toBeGreaterThan(223 / 71);
    expect(round(96)[1]).toBeLessThan(22 / 7);
    expect(rules.filter((r) => !inCircle(r)).map((r) => r.id)).toEqual(['rule-pi']);
  });
  it('closes the path of a moon only when the power is 2', () => {
    // the furthest point of each turn stays in the same direction if the path closes
    const drift = (power: number): number => {
      const o = new Orbit();
      const far: number[] = [];
      let [a, b] = [0, 0];
      run(6000, () => {
        o.step(0.016, { ...TRUE, power });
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
