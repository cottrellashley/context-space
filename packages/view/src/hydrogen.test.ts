import { describe, expect, it } from 'vitest';
import {
  BOHR,
  energy,
  HARTREE,
  type Here,
  lit,
  look,
  type Mix,
  place,
  type State,
  TICK,
  waveOf,
} from './forms/hydrogen.ts';

const s = (n: number, l: number, m: number): State => ({ n, l, m });
const only = (state: State): Mix => [{ state, much: 1 }];
const h = (): Here => ({ dense: 0, most: 0, vx: 0, vy: 0, vz: 0 });
/** The same numbers in the same order, every time. */
function dice(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('the electron in a hydrogen atom', () => {
  it('gives off light of the colours that are measured', () => {
    // NIST, in a vacuum. The second is measured in air as 656.28, which makes it 656.47 in a vacuum
    expect(waveOf(s(1, 0, 0), s(2, 1, 0)) * 1e9).toBeCloseTo(121.567, 2);
    expect(waveOf(s(2, 0, 0), s(3, 1, 0)) * 1e9).toBeCloseTo(656.47, 1);
    expect(energy(1) * HARTREE).toBeCloseTo(-13.598, 3);
    expect(BOHR).toBeCloseTo(5.2946e-11, 14);
    // one swing between the first two takes 0.4055 femtoseconds
    expect(((2 * Math.PI) / (energy(2) - energy(1))) * TICK * 1e15).toBeCloseTo(0.4055, 3);
    expect(lit(s(1, 0, 0), s(2, 1, 1))).toBe(true);
    expect(lit(s(1, 0, 0), s(2, 0, 0))).toBe(false);
  });

  it('is somewhere: all the chances come to 1', () => {
    for (const state of [s(1, 0, 0), s(2, 1, 1), s(3, 2, -1), s(4, 0, 0), s(5, 3, 2)]) {
      const out = h();
      let sum = 0;
      const [R, N, M] = [state.n ** 2 * 5 + 14, 500, 40];
      for (let i = 0; i < N; i++) {
        const r = ((i + 0.5) / N) * R;
        for (let j = 0; j < M; j++) {
          const c = -1 + (2 * (j + 0.5)) / M;
          const q = r * Math.sqrt(1 - c * c);
          look(only(state), 0, q * 0.6, q * 0.8, r * c, out);
          sum += out.dense * r * r * (R / N) * (2 / M) * 2 * Math.PI;
        }
      }
      expect(sum, `${state.n} ${state.l} ${state.m}`).toBeCloseTo(1, 2);
    }
  });

  it('flows as the chance of finding it changes', () => {
    // what flows out of a place is what the chance there goes down by: the two sides of one equation
    const mix: Mix = [
      { state: s(1, 0, 0), much: Math.sqrt(0.5) },
      { state: s(2, 1, 1), much: Math.sqrt(0.3) },
      { state: s(3, 2, -1), much: Math.sqrt(0.2) },
    ];
    const out = h();
    const dense = (t: number, x: number, y: number, z: number): number => {
      look(mix, t, x, y, z, out);
      return out.dense;
    };
    const flow = (k: 'vx' | 'vy' | 'vz', t: number, x: number, y: number, z: number): number => {
      look(mix, t, x, y, z, out);
      return out[k] * out.dense;
    };
    const e = 1e-3;
    for (const [t, x, y, z] of [
      [0.7, 1.1, -0.4, 0.8],
      [3.1, -2.2, 1.3, -0.5],
      [9.4, 0.3, 3.1, 2.4],
      [21, 4, -1, -3],
    ] as const) {
      const grows = (dense(t + e, x, y, z) - dense(t - e, x, y, z)) / (2 * e);
      const leaves =
        (flow('vx', t, x + e, y, z) - flow('vx', t, x - e, y, z)) / (2 * e) +
        (flow('vy', t, x, y + e, z) - flow('vy', t, x, y - e, z)) / (2 * e) +
        (flow('vz', t, x, y, z + e) - flow('vz', t, x, y, z - e)) / (2 * e);
      expect(Math.abs(grows + leaves)).toBeLessThan(1e-7);
      expect(Math.abs(grows)).toBeGreaterThan(1e-6);
    }
  });

  it('puts its points where the electron is found', () => {
    const random = dice(4);
    const mean = (mix: Mix, t: number, of: (p: readonly number[]) => number, n = 6000): number => {
      let sum = 0;
      for (let i = 0; i < n; i++) sum += of(place(mix, t, random));
      return sum / n;
    };
    const far = (p: readonly number[]): number => Math.hypot(...p);
    // (3n² − l(l + 1)) / 2 Bohr radii from the middle, on average
    expect(mean(only(s(1, 0, 0)), 0, far)).toBeCloseTo(1.5, 1);
    expect(mean(only(s(2, 1, 0)), 0, far) / 5).toBeCloseTo(1, 1);
    expect(mean(only(s(4, 2, 1)), 0, far) / 21).toBeCloseTo(1, 1);
    // half of the one and half of the other: it stands above the middle, and half a swing later below it
    const both: Mix = [
      { state: s(1, 0, 0), much: Math.SQRT1_2 },
      { state: s(2, 1, 0), much: Math.SQRT1_2 },
    ];
    const swing = (2 * Math.PI) / (energy(2) - energy(1));
    const up = (p: readonly number[]): number => p[2]!;
    // 2^7.5 / 3^5 = 0.745 Bohr radii each way
    const many = 40_000;
    expect(mean(both, 0, up, many)).toBeCloseTo(0.745, 1);
    expect(mean(both, swing / 2, up, many)).toBeCloseTo(-0.745, 1);
    expect(mean(both, swing / 4, up, many)).toBeCloseTo(0, 1);
  });
});
