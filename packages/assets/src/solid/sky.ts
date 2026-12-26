import { clamp, seeded, TAU } from '@hkp/engine';
import { aboutX, aboutY, aboutZ, after, ball, GRAIN, Maker, type Piece, type Vec } from '@hkp/solid';
import { worldMap } from './land.ts';
import { since, type Thing } from './thing.ts';

const random = seeded(3);
const gauss = (): number => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(TAU * random());
const STARS = Array.from({ length: 2600 }, (_, i) => {
  const core = i < 700;
  const r = core ? Math.abs(gauss()) * 0.09 : 0.07 + 0.45 * Math.sqrt(random());
  const arm = Math.floor(random() * 2) * Math.PI;
  return {
    r,
    a: core ? random() * TAU : arm + Math.log(r / 0.05) * 2.9 + gauss() * (i % 4 ? 0.2 : 0.9),
    y: gauss() * (core ? 0.05 : 0.012),
    wild: [gauss() * 0.23, gauss() * 0.2, gauss() * 0.23] as Vec,
    birth: random(),
    size: 0.5 + random(),
  };
});
export const galaxy: Thing = {
  id: 'galaxy',
  name: 'Galaxy',
  phase: 0,
  scale: 21,
  complexity: 0.17,
  from: 13.6e9,
  rise: 6e8,
  out: ['atom'],
  pull: 0.5,
  turn: 1.5,
  tip: 0.95,
  rest: 1.15,
  tall: 1.3,
  touch: 'New stars light along its arms.',
  pieces({ ago, sec, since: t, presence, px }) {
    const order = since(ago, 13.0e9, 8.5e9);
    const g = new Float32Array(STARS.length * GRAIN);
    let n = 0;
    const some = clamp(px / 260, 0.4, 1);
    for (const [i, s] of STARS.entries()) {
      if ((i * 0.618) % 1 > some) continue;
      if (s.birth > 0.12 + presence) continue;
      const a = s.a + (sec * 0.05) / (0.25 + s.r) + (1 - order) * s.wild[0] * 3;
      const p: Vec = [
        Math.cos(a) * s.r * order + s.wild[0] * (1 - order),
        s.y * order + s.wild[1] * (1 - order),
        Math.sin(a) * s.r * order + s.wild[2] * (1 - order),
      ];
      const lit = Math.exp(-((s.r - t * 0.16) ** 2) * 900) * clamp(4 - t);
      g.set(
        [
          ...p,
          -Math.sin(a),
          0,
          Math.cos(a),
          0.003 + 0.003 * s.size + 0.009 * lit,
          clamp(0.35 + 0.5 * s.size + lit),
        ],
        n++ * GRAIN,
      );
    }
    return [
      { shape: ball, size: 0.045 * presence, wash: 'warm', skin: 'star' },
      { grains: g, count: n, wash: 'ink', width: 1.5 },
    ];
  },
};

const ORBITS = [0.115, 0.155, 0.2, 0.25, 0.345, 0.43, 0.5, 0.56];
const BODIES = [0.0085, 0.013, 0.0145, 0.011, 0.034, 0.029, 0.021, 0.02];
const WASHES = ['matter', 'ochre', 'sea', 'ochre', 'ochre', 'warm', 'sea', 'sea'] as const;
/** Years before today that each had gathered. The giants came first. */
const GATHER = [4.52e9, 4.51e9, 4.5e9, 4.55e9, 4.564e9, 4.563e9, 4.5625e9, 4.562e9];
const DUST = Array.from({ length: 3000 }, () => {
  const r = 0.07 + 0.55 * random() ** 0.8;
  return {
    r,
    a: random() * TAU,
    y: gauss() * 0.012,
    wild: [gauss() * 0.24, gauss() * 0.2, gauss() * 0.24] as Vec,
    size: random(),
    id: random(),
  };
});
const ring = (() => {
  const row = (i: number): readonly [number, number] =>
    [
      [1.45, 0.02],
      [2.2, 0.02],
      [2.2, -0.02],
      [1.45, -0.02],
      [1.45, 0.02],
    ][i] as [number, number];
  return new Maker()
    .skin(
      (i, j) => {
        const [r, y] = row(i);
        const a = (j / 48) * TAU;
        return [Math.cos(a) * r, y, Math.sin(a) * r];
      },
      4,
      48,
      (i) => [row(i)[0], 0],
    )
    .shape('ring');
})();
export const system: Thing = {
  id: 'system',
  name: 'Solar System',
  phase: 0,
  scale: 12.6,
  complexity: 0.09,
  from: 4.569e9,
  rise: 1.5e6,
  out: ['galaxy', 'atom'],
  pull: 1.1,
  turn: 0.8,
  tip: 0.5,
  rest: 1.25,
  tall: 1.5,
  touch: 'A comet falls in from the edge.',
  pieces({ ago, sec, since: t }) {
    const flat = since(ago, 4.5688e9, 4.5668e9);
    const left = 0.14 + 0.86 * (1 - since(ago, 4.564e9, 4.49e9));
    const lit = since(ago, 4.5682e9, 4.5672e9);
    const out: Piece[] = [
      { shape: ball, size: 0.058 * (0.2 + 0.8 * lit), wash: 'warm', skin: 'star', outline: 1.1 },
    ];
    const GRAINS_IN = DUST.length + 90;
    const g = new Float32Array(2 * GRAINS_IN * GRAIN);
    let n = 0;
    let near = 0;
    for (const d of DUST) {
      if (d.id > left) continue;
      const belt = left < 0.3 ? (d.id < 0.07 ? 0.293 + (d.r - 0.4) * 0.05 : 0.63 + (d.r - 0.4) * 0.07) : d.r;
      const a = d.a + (sec * 0.028) / belt ** 1.5;
      const p: Vec = [
        Math.cos(a) * belt * flat + d.wild[0] * (1 - flat),
        d.y * flat + d.wild[1] * (1 - flat),
        Math.sin(a) * belt * flat + d.wild[2] * (1 - flat),
      ];
      g.set(
        [...p, -Math.sin(a), 0, Math.cos(a), 0.003 + 0.0062 * d.size * flat, 0.85],
        (belt < 0.27 && flat > 0.3 ? GRAINS_IN + near++ : n++) * GRAIN,
      );
    }
    // its light, as strokes that stand round it
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * TAU + sec * 0.03;
      const long = 0.01 + 0.009 * (i % 2) + 0.004 * Math.sin(sec * 2 + i * 2.4);
      const u: Vec = [Math.cos(a), Math.sin(a) * 0.88, Math.sin(a) * 0.48];
      g.set([...(u.map((v) => v * (0.075 + long)) as unknown as Vec), ...u, long, lit], n++ * GRAIN);
    }
    if (t < 9) {
      const k = 1 - t / 9;
      const at = (s: number): Vec => {
        const w = s * 5.4 - 2.7;
        return [0.62 * Math.cos(w) - 0.36, 0.1 * Math.sin(w), 0.36 * Math.sin(w)];
      };
      const p = at(k);
      const h = Math.hypot(...p);
      for (let i = 0; i < 40; i++) {
        const s = (i / 40) * 0.2;
        g.set(
          [
            p[0] * (1 + s / h),
            p[1] * (1 + s / h) + 0.02 * s * Math.sin(i * 7),
            p[2] * (1 + s / h) + 0.12 * s * Math.sin(i * 5),
            p[0] / h,
            p[1] / h,
            p[2] / h,
            0.012,
            0.9 - s * 4,
          ],
          n++ * GRAIN,
        );
      }
      out.push({ shape: ball, at: p, size: 0.009, wash: 'ice' });
    }
    out.push(
      { grains: g, count: n, wash: 'ink', width: 1.1 },
      { grains: g.subarray(GRAINS_IN * GRAIN), count: near, wash: 'hot', width: 1.2 },
    );
    ORBITS.forEach((r, i) => {
      const born = since(ago, GATHER[i]! + 3e6, GATHER[i]!);
      if (born < 0.02) return;
      const a = i * 2.1 + (sec * 0.028) / r ** 1.5;
      const at: Vec = [Math.cos(a) * r, 0, Math.sin(a) * r];
      const size = BODIES[i]! * Math.cbrt(born);
      out.push({
        shape: ball,
        at,
        size,
        turn: after(aboutZ(0.35), aboutY(sec)),
        wash: WASHES[i]!,
        lamp: [0, 0, 0],
        skin: i > 3 && i < 6 ? 'bands' : 'plain',
        how: [1, 0, 0, 0],
      });
      if (i === 5)
        out.push({
          shape: ring,
          at,
          size,
          turn: after(aboutZ(0.45), aboutX(0.2)),
          wash: 'paper',
          outline: 0.7,
        });
    });
    return out;
  },
};

const LUNAR = Array.from({ length: 420 }, () => ({
  a: random() * TAU,
  r: 1.5 + random() * 0.9,
  y: gauss() * 0.05,
  id: random(),
}));
export const earth: Thing = {
  id: 'earth',
  name: 'Earth',
  phase: 0,
  scale: 7.1,
  complexity: 0.2,
  from: 4.56e9,
  rise: 4e7,
  out: ['system', 'atom'],
  pull: 0.8,
  turn: 0.5,
  tip: 0.12,
  rest: 1.05,
  tall: 1.1,
  touch: 'A rock strikes it, and it rings.',
  pieces({ ago, sec, px, since: t, sway, presence }) {
    const R = 0.38 * Math.cbrt(presence);
    const melt = 1 - since(ago, 4.495e9, 4.44e9);
    const crust = since(ago, 4.499e9, 4.42e9);
    const sea = since(ago, 4.42e9, 4.2e9);
    const snow = Math.max(since(ago, 7.25e8, 7.1e8) * (1 - since(ago, 6.4e8, 6.3e8)), 0);
    const ice =
      0.24 -
      0.12 * (since(ago, 3e8, 2.5e8) - since(ago, 4e7, 3e6)) -
      0.12 +
      0.94 * snow +
      0.08 * since(ago, 3e4, 2.4e4) * (1 - since(ago, 1.8e4, 1.1e4));
    const map = worldMap(ago, px);
    const spin = after(aboutZ(-0.41), aboutY(sec * 0.16 - 1.2));
    const out: Piece[] = [
      {
        shape: ball,
        size: [R * (1 + 0.06 * sway), R * (1 - 0.06 * sway), R],
        turn: spin,
        wash: 'sea',
        skin: 'earth',
        how: [melt, crust, sea, ice],
        ...(map ? { map } : {}),
        outline: 1.25,
      },
    ];
    const made = since(ago, 4.5e9, 4.486e9);
    const g = new Float32Array((LUNAR.length + 60) * GRAIN);
    let n = 0;
    if (made > 0 && made < 1) {
      for (const d of LUNAR) {
        if (d.id < made * 1.1 - 0.05) continue;
        const a = d.a + (sec * 0.9) / d.r ** 1.5;
        g.set(
          [Math.cos(a) * d.r * R, d.y * R, Math.sin(a) * d.r * R, -Math.sin(a), 0, Math.cos(a), 0.018, 0.9],
          n++ * GRAIN,
        );
      }
    }
    if (made > 0.05) {
      const a = 0.9 + sec * 0.24;
      const far = R * (1.5 + 0.55 * since(ago, 4.48e9, 1e9));
      out.push({
        shape: ball,
        at: [Math.cos(a) * far, Math.sin(a) * far * 0.12, Math.sin(a) * far],
        size: R * 0.25 * Math.cbrt(made),
        turn: aboutY(-a),
        wash: 'matter',
        skin: 'moon',
        how: [1 - since(ago, 4.48e9, 4.4e9), since(ago, 4.4e9, 3.9e9), since(ago, 3.9e9, 3.2e9), 0],
      });
    }
    if (t < 1.6) {
      for (let i = 0; i < 60; i++) {
        const a = i * 2.4;
        const o = 0.25 + 0.5 * ((i * 0.618) % 1);
        const s = t * (0.4 + 0.5 * ((i * 0.37) % 1));
        const u: Vec = [0.5 + Math.cos(a) * o, 0.62 + Math.sin(a) * o * 0.6, 0.6];
        const h = Math.hypot(...u);
        const d: Vec = [u[0] / h, u[1] / h, u[2] / h];
        const r = R + s * 0.35 - s * s * 0.2;
        if (r > R) g.set([d[0] * r, d[1] * r, d[2] * r, ...d, 0.016, clamp(1.6 - t)], n++ * GRAIN);
      }
    }
    if (n) out.push({ grains: g, count: n, wash: melt > 0.5 ? 'hot' : 'ink', width: 1.5 });
    return out;
  },
};
