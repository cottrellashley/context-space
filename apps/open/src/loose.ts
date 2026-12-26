import { clamp } from '@hkp/engine';
import type { Vec } from '@hkp/solid';
import { AHEAD, ground, R, RIGHT, UP, VOLCANOES } from './ground.ts';

/** Things that fly: what a strike throws up, what a volcano throws out, steam, and stones on their way down. */
export interface Bit {
  /** Metres ahead of the site, to its right and up. */
  f: number;
  r: number;
  u: number;
  vf: number;
  vr: number;
  vu: number;
  age: number;
  life: number;
  size: number;
  heat: number;
  kind: 'stone' | 'steam' | 'rain';
}
export interface Falling {
  to: Vec;
  from: Vec;
  t: number;
  seconds: number;
  wide: number;
}
/** What everything here falls with, in metres a second every second. */
const G = 9.81;
const dice = Math.random;

export const height = (f: number, r: number, fine = 0.4): number => ground(toward(f, r), fine).high;
export const toward = (f: number, r: number): Vec => {
  const v: Vec = [
    UP[0] * R + AHEAD[0] * f + RIGHT[0] * r,
    UP[1] * R + AHEAD[1] * f + RIGHT[1] * r,
    UP[2] * R + AHEAD[2] * f + RIGHT[2] * r,
  ];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** The height of each rim, which is where things come out. */
const rims = VOLCANOES.map((v) =>
  Math.max(
    ...[0, 1, 2, 3].map((i) =>
      height(v.f + v.crater * Math.cos(i * 1.57), v.r + v.crater * Math.sin(i * 1.57), 40),
    ),
  ),
);

export class Loose {
  readonly bits: Bit[] = [];
  readonly falling: Falling[] = [];
  readonly rings: { f: number; r: number; at: number; k: number }[] = [];
  shake = 0;
  #next = 2.5;
  #burst = 1;
  #puff = 0;
  onstrike: ((f: number, r: number, wide: number) => void) | undefined;

  /** Something comes down here, out of the sky at about the speed that things really do. */
  drop(f: number, r: number, wide: number): void {
    const to: Vec = [f, r, Math.max(0, height(f, r, 2))];
    const a = dice() * 1.4 - 0.7;
    const long = 15000;
    this.falling.push({
      to,
      from: [f + long * Math.cos(a) * 0.75, r + long * (Math.sin(a) + 0.25), to[2] + long * 0.7],
      t: 0,
      seconds: 1.05,
      wide,
    });
  }

  #throw(
    n: number,
    f: number,
    r: number,
    u: number,
    fast: number,
    size: number,
    narrow: number,
    life: number,
  ): void {
    for (let i = 0; i < n && this.bits.length < (life > 7.9 ? 800 : 1500); i++) {
      const a = dice() * Math.PI * 2;
      const up = narrow + (1 - narrow) * dice();
      const v = fast * (0.35 + 0.65 * dice());
      const flat = Math.sqrt(Math.max(0, 1 - up * up)) * v;
      this.bits.push({
        f,
        r,
        u: u + 0.1,
        vf: Math.cos(a) * flat,
        vr: Math.sin(a) * flat,
        vu: up * v,
        age: 0,
        life: life * (0.6 + 0.6 * dice()),
        size: size * (0.4 + dice()),
        heat: 0.7 + 0.3 * dice(),
        kind: 'stone',
      });
    }
  }

  step(dt: number, melt: number, rain: number, wander: Vec): void {
    this.shake *= Math.exp(-dt * 2.6);
    for (const s of this.rings) s.at += dt;
    while (this.rings[0] && this.rings[0].at > 9) this.rings.shift();
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const s = this.falling[i]!;
      s.t += dt / s.seconds;
      if (s.t < 1) continue;
      this.falling.splice(i, 1);
      const [f, r, u] = s.to;
      const d = Math.hypot(f - wander[0], r - wander[1]);
      const fast = 9 + s.wide * 1.35;
      this.#throw(d < 1500 ? 150 : 70, f, r, u, fast, 0.1 + s.wide * 0.012, 0.52, (2 * fast) / G + 1);
      this.rings.push({ f, r, at: 0, k: 1 });
      if (this.rings.length > 4) this.rings.shift();
      this.shake = Math.min(1, this.shake + (s.wide / Math.max(40, d)) * 1.4);
      this.onstrike?.(f, r, s.wide);
    }
    // leftovers from the making of the planets still fall by themselves
    this.#next -= dt;
    if (this.#next < 0) {
      this.#next = 4 + dice() * 7;
      const f = 260 * 30 ** dice();
      this.drop(f, (dice() - 0.5) * f * 1.1, 9 + f * 0.012);
    }
    // the mountains throw lava without a pause
    this.#burst -= dt;
    if (this.#burst < 0) {
      this.#burst = 0.07;
      const beat = 0.6 + 0.4 * Math.sin(performance.now() / 900) * Math.sin(performance.now() / 2300);
      VOLCANOES.forEach((v, i) => {
        const fast = [215, 235, 50][i]! * beat;
        this.#throw(
          i === 2 ? 5 : 2,
          v.f,
          v.r,
          rims[i]! + 10,
          fast,
          [26, 34, 1.3][i]!,
          0.955,
          [26, 30, 8][i]!,
        );
      });
      // and here and there the lava spits
      if (melt > 0.2 && dice() < 0.12)
        this.#throw(12, 45 + dice() ** 2 * 260, (dice() - 0.5) * 220, 0, 8, 0.14, 0.7, 2.4);
    }
    this.#puff -= dt;
    if (this.#puff < 0) {
      this.#puff = 0.22;
      const which = dice() < 0.55 ? 0 : dice() < 0.6 ? 1 : 2;
      const v = VOLCANOES[which];
      const s = v.high / 3000;
      this.bits.push({
        f: v.f,
        r: v.r + (dice() - 0.5) * v.crater,
        u: rims[which]!,
        vf: 0,
        vr: (20 + 30 * dice()) * s,
        vu: (75 + 60 * dice()) * s,
        age: 0,
        life: 30,
        size: v.crater * (0.3 + 0.3 * dice()),
        heat: -1,
        kind: 'steam',
      });
    }
    if (rain > 0.02)
      for (let i = 0; i < 26 * rain && this.bits.length < 1700; i++) {
        const d = 3 + 60 * dice();
        const a = (dice() - 0.5) * Math.PI * 2;
        this.bits.push({
          f: wander[0] + d * Math.cos(a),
          r: wander[1] + d * Math.sin(a),
          u: wander[2] + 24 + 8 * dice(),
          vf: -2,
          vr: 3,
          vu: -9,
          age: 0,
          life: 4,
          size: 0.018,
          heat: -1,
          kind: 'rain',
        });
      }
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]!;
      b.age += dt;
      if (b.kind === 'steam') {
        b.vu *= Math.exp(-dt * 0.055);
        b.vr += dt * 1.1;
      } else if (b.kind === 'stone') b.vu -= G * dt;
      b.f += b.vf * dt;
      b.r += b.vr * dt;
      b.u += b.vu * dt;
      const floor = b.kind === 'rain' ? 0 : b.vu < 0 && b.kind === 'stone' ? (b.life > 12 ? 300 : 0) : -1;
      if (b.age > b.life || b.u < floor) {
        this.bits[i] = this.bits[this.bits.length - 1]!;
        this.bits.pop();
      } else if (b.kind === 'stone') b.heat = clamp(b.heat - (dt * 0.75) / b.life);
    }
  }
}
