import { clamp } from '@hkp/engine';
import { add, long, type Mat, times, turned, unit, type Vec } from '@hkp/solid';
import { gas, order, reach, size } from './data.ts';
import { smooth } from './eye.ts';
import type { Chip, Held, Program } from './gl.ts';
import { AU, AWAY, anomaly, HEAVY, PLANETS, places, planetAt } from './places.ts';
import { GRAIN, HEART } from './shaders.ts';
import table from './stars.json' with { type: 'json' };

const TAU = Math.PI * 2;
const D = Math.PI / 180;
/** Always the same numbers, so that a star is where it was the last time. */
function dice(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const EACH = 10;
const PATH = 200;

/** The measured stars round the black hole: how each lies, and when it was last closest. */
const orbits = table.stars.map((s) => {
  const [name, arc, e, i, node, peri, at, years] = s as [
    string,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const a = arc * 8246.7 * AU;
  const [ci, si, cn, sn, cw, sw] = [i, node, peri].flatMap((x) => [Math.cos(x * D), Math.sin(x * D)]) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  // north and east on the sky, and away from us
  const P: Vec = [cw * sn + sw * cn * ci, cw * cn - sw * sn * ci, sw * si];
  const Q: Vec = [-sw * sn + cw * cn * ci, -sw * cn - cw * sn * ci, cw * si];
  return { name, a, e, at, years, P, Q };
});
export type Orbit = (typeof orbits)[number];
export const orbitAt = (o: Orbit, year: number): Vec => {
  const E = anomaly(((year - o.at) / o.years) * TAU, o.e);
  return add(times(o.P, o.a * (Math.cos(E) - o.e)), o.Q, o.a * Math.sqrt(1 - o.e * o.e) * Math.sin(E));
};
export { orbits };

export interface Look {
  readonly view: Mat;
  /** Pixels to one radian in the middle of the page. */
  readonly focal: number;
  readonly ago: number;
  readonly high: number;
}

/** Everything in the sky that is not a ball: galaxies, stars, dust and the paths of things. */
export class Sky {
  readonly #chip: Chip;
  readonly #grain: Program;
  readonly #heart: Program;
  readonly #web: Held;
  readonly #disc: Held;
  readonly #dust: Held;
  readonly #paths: Held;
  readonly #round: Held;
  readonly #work = new Float32Array(9000 * EACH);
  readonly #stars: { r: number; a: number; y: number; wild: Vec; size: number; birth: number }[];
  readonly #bits: { r: number; a: number; y: number; wild: Vec; size: number; id: number }[];
  #first = -1;
  readonly #lines: Float32Array;
  #discAt = -1;
  readonly #discData: Float32Array;

  constructor(chip: Chip, phone: boolean) {
    this.#chip = chip;
    this.#grain = chip.program(GRAIN);
    this.#heart = chip.program(HEART);
    [this.#web, this.#disc, this.#dust, this.#paths, this.#round] = [0, 0, 0, 0, 0].map(() =>
      chip.grains(),
    ) as [Held, Held, Held, Held, Held];
    const some = dice(7);
    const gauss = (): number => (some() + some() + some() + some() - 2) * 1.0;
    /** How far off the furthest things that can be seen are now, in millions of parsecs. */
    const EDGE = 14160;
    // galaxies lie along threads that meet in knots. Where these lie is made up
    const N = phone ? 5000 : 9000;
    const web = new Float32Array(N * EACH);
    const knots = Array.from({ length: 260 }, (_, i) => {
      const v = unit([gauss(), gauss(), gauss()]);
      // all that can be seen is a ball with us in the middle, and some lie at its edge so that it has the shape of one
      return times(v, EDGE * (i < 110 ? 0.97 : Math.cbrt(some())));
    });
    for (let i = 0; i < N; i++) {
      const a = knots[Math.floor(some() * knots.length)]!;
      const near = knots.map((k) => ({ k, d: long(add(k, a, -1)) })).sort((p, q) => p.d - q.d)[
        1 + Math.floor(some() * 3)
      ]!;
      const u = some() ** 1.6;
      const w = 160 + 420 * u;
      const q = add(add(times(a, 1 - u), near.k, u), [gauss() * w, gauss() * w, gauss() * w]);
      const p = times(q, Math.min(1, EDGE / long(q)));
      const d = unit([gauss(), gauss(), gauss()]);
      web.set([...p, ...d, 9 + 14 * some(), 0.8 + 1.1 * some() ** 3, 0.35 + 0.6 * some(), -1], i * EACH);
    }
    chip.fill(this.#web, web, N, false);

    // the disc: four arms, two of them stronger, a bar, and stars between
    const M = phone ? 9000 : 16000;
    this.#stars = Array.from({ length: M }, (_, i) => {
      const kind = i % 10;
      const bar = kind < 2;
      let r = bar ? Math.abs(gauss()) * 2.6 : 2.6 + 11.5 * some() ** 1.25;
      let a = some() * TAU;
      if (bar) {
        const [x, z] = [gauss() * 3.4, gauss() * 1.1];
        r = Math.hypot(x, z);
        a = Math.atan2(z, x) + 0.5;
      } else if (kind < 9) {
        const arm = Math.floor(some() * 6);
        const at = [0, Math.PI, 0, Math.PI, Math.PI / 2, -Math.PI / 2][arm]!;
        a = at + 0.5 + Math.log(r / 2.8) / Math.tan(12.8 * D) + gauss() * (0.14 + 0.34 * some() ** 2);
      }
      return {
        r,
        a,
        y: gauss() * (bar ? 0.55 : 0.16) * (r < 2.4 ? 1.4 : 1),
        wild: [gauss() * 7, gauss() * 6, gauss() * 7] as Vec,
        size: some(),
        birth: some(),
      };
    });
    this.#discData = new Float32Array(M * EACH);

    this.#bits = Array.from({ length: phone ? 4200 : 8000 }, () => ({
      r: 0.35 * 170 ** (some() ** 0.62),
      a: some() * TAU,
      y: gauss(),
      wild: [gauss() * 9000, gauss() * 8000, gauss() * 9000] as Vec,
      size: some(),
      id: some(),
    }));
    // the paths that the planets keep to, with the Sun in the middle, in the distance of the Earth from it
    const lines: number[] = [];
    PLANETS.forEach((_, i) => {
      let a = times(planetAt(i, 0), 1 / AU);
      for (let k = 1; k <= PATH; k++) {
        const b = times(planetAt(i, k / PATH), 1 / AU);
        const d = add(b, a, -1);
        const l = long(d);
        lines.push(...times(add(a, b), 0.5), ...times(d, 1 / l), l / 2, 1, i === 2 ? 0.75 : 0.42, -1);
        a = b;
      }
    });
    this.#lines = new Float32Array(lines);
  }

  #draw(h: Held, view: Mat, off: Vec, size: number, fade: number, more: Record<string, number> = {}): void {
    if (fade < 0.01 || !h.count) return;
    this.#chip.use(this.#grain, {
      view,
      off: times(off, 1 / size),
      size: 1,
      wide: 1,
      least: 0,
      fade,
      ...more,
    });
    this.#chip.each(h);
  }

  /** The other galaxies. Space itself was smaller, so they were closer together. */
  web(o: Look, fromGalaxy: Vec): void {
    const s = size(o.ago);
    const MPC = 3.0856776e22;
    const k = smooth(13.45e9, 12.6e9, o.ago);
    const dawn = smooth(13.75e9, 13.5e9, o.ago);
    this.#draw(
      this.#web,
      o.view,
      times(fromGalaxy, -1),
      MPC * s,
      smooth(2.5e21, 6e22, o.high) * (0.25 * dawn + 0.75 * k),
      { least: 1.2 },
    );
  }

  /** The Milky Way. `turn` is how far round it has gone. */
  disc(o: Look, view: Mat, fromGalaxy: Vec, fade: number): void {
    if (fade < 0.01) return;
    const key = Math.round(clamp(o.ago / 1e10, 0, 1.4) * 2500);
    if (key !== this.#discAt) {
      this.#discAt = key;
      const flat = order(o.ago) ** 0.7;
      const grown = clamp(0.32 + (0.68 * reach(o.ago)) / 4.25);
      const born = smooth(13.6e9, 10.4e9, o.ago);
      let n = 0;
      for (const s of this.#stars) {
        if (s.birth > 0.03 + 0.97 * born) continue;
        const a = s.a + (1 - flat) * s.wild[0] * 0.7;
        const r = s.r * grown;
        const [c, d] = [Math.cos(a), Math.sin(a)];
        // before there was a disc there were clumps, which fell together
        const p: Vec = [
          c * r * flat + s.wild[0] * 0.75 * (1 - flat),
          s.y * (0.5 + 0.5 * flat) + s.wild[1] * 0.75 * (1 - flat),
          -d * r * flat + s.wild[2] * 0.75 * (1 - flat),
        ];
        this.#discData.set(
          [
            ...p,
            -d,
            0,
            -c,
            0.035 + 0.08 * s.size,
            0.55 + 0.95 * s.size ** 5,
            0.22 + 0.6 * s.size,
            r < 1.2 && s.size > 0.4 ? 0.85 : -1,
          ],
          n++ * EACH,
        );
      }
      this.#chip.fill(this.#disc, this.#discData, n, false);
    }
    this.#draw(this.#disc, view, times(fromGalaxy, -1), 3.0856776e19, fade, {
      least: 1.3,
      wide: clamp(this.#thick(o), 0.8, 1.25),
      most: 26,
    });
  }
  #thick(o: Look): number {
    return 2.6e21 / o.high;
  }

  /** The cloud that the Sun was made in, then its disc of gas and dust, and then the two belts that are left. */
  dust(o: Look, view: Mat, fromSun: Vec, sec: number): void {
    const { ago } = o;
    const seen = smooth(3e10, 4e11, o.high) * smooth(6e16, 8e15, o.high) * smooth(4.62e9, 4.59e9, ago);
    if (seen < 0.01) return;
    const flat = smooth(4.5686e9, 4.5672e9, ago);
    const left = ago > 4.5673e9 ? 1 : clamp(0.1 + 0.9 * gas(ago)) * smooth(4.35e9, 4.5e9, ago);
    const old = 1 - left;
    const g = this.#work;
    let n = 0;
    for (const d of this.#bits) {
      const belt = d.id > left;
      if (belt && d.id > 0.97 * old + 0.06 * left) continue;
      if (belt && ago < 4.3e9 && d.id < 0.86) continue;
      let r = d.r;
      if (belt) r = d.size < 0.4 ? 2.2 + 1.1 * ((d.id * 31) % 1) : 39 + 9 * ((d.id * 57) % 1);
      // the young planets sweep their own paths clean
      const swept = PLANETS.slice(4, 8).some(
        ([, a]) => Math.abs(r / a - 1) < 0.1 * (1 - smooth(4.5665e9, 4.5669e9, ago)),
      );
      if (!belt && swept && flat > 0.6) continue;
      const a = d.a + (sec * 0.55) / (0.4 + r ** 0.75) + (1 - flat) * d.wild[0] * 2e-4;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const tall = d.y * r * (belt ? 0.06 : 0.045 * (r / 10) ** 0.25);
      const f = flat ** 0.6;
      const w = (1 - f) ** 3;
      const spread = r * (1 + 5 * (f < 1 ? 1 - f : 0));
      const p: Vec = [
        c * spread + d.wild[0] * w,
        tall * (1 + 9 * (1 - f)) + d.wild[1] * w,
        -s * spread + d.wild[2] * w,
      ];
      const near = !belt && f > 0.4 && r < 1.6 + 2.5 * smooth(4.5665e9, 4.5673e9, ago);
      const l = (belt ? 0.006 : 0.011) * spread * (0.4 + d.size) + 60 * w * d.size;
      g.set(
        [
          ...p,
          -s,
          0,
          -c,
          l,
          0.7 + 0.9 * d.size ** 3,
          (0.4 + 0.55 * d.size) * (belt ? 0.7 : 1),
          near ? 0.35 + 0.6 * d.size : -1,
        ],
        n++ * EACH,
      );
    }
    this.#chip.fill(this.#dust, g, n, true);
    this.#draw(this.#dust, view, times(fromSun, -1), AU, seen, { least: 1.1 });
  }

  /** The light of a star, as short strokes round it. `much` is how strongly it is drawn. */
  shine(o: Look, view: Mat, from: Vec, radius: number, sec: number, much: number, far = 1): void {
    const px = -turned(view, times(from, -1))[2] / o.focal;
    const k = Math.max(radius, px * 2.4);
    const fade = much * smooth(o.focal * 0.6, o.focal * 0.3, radius / px);
    const g = this.#work;
    let n = 0;
    const [r, u]: [Vec, Vec] = [
      [view[0], view[1], view[2]],
      [view[3], view[4], view[5]],
    ];
    const N = far > 1 ? 90 : 40;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU + sec * 0.03;
      const long_ = (0.22 + 0.2 * (i % 2) + 0.06 * Math.sin(sec * 2 + i * 2.4)) * far;
      const d = add(times(r, Math.cos(a)), u, Math.sin(a));
      g.set([...times(d, 1.25 + 0.2 / far + long_), ...d, long_, 1.2, 0.95, far > 1 ? 0.9 : -1], n++ * EACH);
    }
    this.#chip.fill(this.#round, g, n, true);
    this.#draw(this.#round, view, times(from, -1), k, fade);
  }
  /** Any strokes at all, measured in `size` from the middle of a place. */
  strokes(lines: Float32Array, view: Mat, from: Vec, size: number, fade: number, more = {}): void {
    if (fade < 0.01) return;
    this.#chip.fill(this.#round, lines, lines.length / EACH, true);
    this.#draw(this.#round, view, times(from, -1), size, fade, more);
  }
  /** While the Sun was still growing it threw out two jets from its poles. */
  jets(o: Look, view: Mat, fromSun: Vec, sec: number): void {
    const g = this.#work;
    const jet =
      smooth(4.5676e9, 4.5672e9, o.ago) *
      smooth(4.5645e9, 4.5662e9, o.ago) *
      smooth(4e11, 2e12, o.high) *
      smooth(3e15, 6e14, o.high);
    if (jet > 0.01) {
      let n = 0;
      for (let i = 0; i < 520; i++) {
        const [h1, h2] = [(i * 0.618034) % 1, (i * 0.754878) % 1];
        const side = i % 2 ? 1 : -1;
        const f = (h1 + sec * (0.1 + 0.05 * h2)) % 1;
        const y = 0.4 + 52 * f ** 1.5;
        const w = (0.12 + 0.075 * y) * (h2 - 0.5) * 2;
        const a = i * 2.4 + y * 0.12;
        g.set(
          [
            Math.cos(a) * w,
            y * side,
            Math.sin(a) * w,
            0.05 * Math.cos(a) * h2,
            side,
            0.05 * Math.sin(a),
            0.5 + 1.8 * f,
            1.1,
            (1 - f) * 0.95,
            f < 0.4 ? 0.9 - f : -1,
          ],
          n++ * EACH,
        );
      }
      this.#chip.fill(this.#round, g, n, true);
      this.#draw(this.#round, view, times(fromSun, -1), AU, jet);
    }
  }
  /** `wide` is how much wider the paths are than now, because the Sun holds its planets less as it loses weight. */
  paths(o: Look, view: Mat, fromSun: Vec, wide_: number, inner: number): void {
    const born = smooth(4.5635e9, 4.555e9, o.ago);
    const each = PATH;
    const first = PLANETS.findIndex(([, a]) => a * wide_ > inner);
    if (first !== this.#first) {
      this.#first = first;
      this.#chip.fill(this.#paths, this.#lines.subarray(first * each * EACH), (8 - first) * each, false);
    }
    this.#draw(
      this.#paths,
      view,
      times(fromSun, -1),
      AU * wide_,
      smooth(3e10, 4e11, o.high) * smooth(3e15, 4e14, o.high) * born,
    );
  }

  /** The stars that go round the black hole, each on the path that has been measured for it. */
  swarm(o: Look, fromHeart: Vec, year: number): { name: string; at: Vec }[] {
    const seen = smooth(4e12, 5e13, o.high) * smooth(4e17, 4e16, o.high) * smooth(7e6, 5e6, o.ago);
    if (seen < 0.01) return [];
    const g = this.#work;
    const unit_ = AU * 100;
    let n = 0;
    const out: { name: string; at: Vec }[] = [];
    // lines of the paths, darker just behind the star than ahead of it
    for (const s of orbits) {
      const now = ((((year - s.at) / s.years) % 1) + 1) % 1;
      const E0 = anomaly(now * TAU, s.e);
      let a: Vec | undefined;
      const main = s.name === 'S2';
      const K = 120;
      for (let k = 0; k <= K; k++) {
        const E = E0 - (k / K) * TAU;
        const b = times(
          add(times(s.P, s.a * (Math.cos(E) - s.e)), s.Q, s.a * Math.sqrt(1 - s.e * s.e) * Math.sin(E)),
          1 / unit_,
        );
        if (a) {
          const d = add(b, a, -1);
          const l = long(d) || 1e-9;
          const tail = Math.exp((-k / K) * 5);
          if (n < 8900)
            g.set(
              [
                ...times(add(a, b), 0.5),
                ...times(d, 1 / l),
                l / 2,
                0.8 + (main ? 1.1 : 0.6) * tail,
                (main ? 0.5 : 0.17) + 0.5 * tail,
                -1,
              ],
              n++ * EACH,
            );
        } else out.push({ name: s.name, at: times(b, unit_) });
        a = b;
      }
    }
    this.#chip.fill(this.#round, g, n, true);
    this.#draw(this.#round, o.view, times(fromHeart, -1), unit_, seen);
    n = 0;
    for (const s of out)
      g.set([...times(s.at, 1 / unit_), 1, 0, 0, 0, s.name === 'S2' ? 8 : 5.5, 1, 0.95], n++ * EACH);
    this.#chip.fill(this.#dust, g, n, true);
    this.#draw(this.#dust, o.view, times(fromHeart, -1), unit_, seen, { least: 0.1 });
    return smooth(4e12, 5e13, o.high) * smooth(3e17, 5e15, o.high) > 0.4 ? out : [];
  }

  /** Lines that somebody has drawn on the ground of a ball, `turn` being how it lies before the eye. */
  onGround(lines: readonly number[], turn: Mat, from: Vec, radius: number): void {
    const n = lines.length / EACH;
    if (!n) return;
    this.#chip.fill(this.#round, new Float32Array(lines), n, true);
    this.#draw(this.#round, turn, times(from, -1), radius, 1);
  }

  /** The hole itself. `went` is time for the gas, in the time that light takes to cross half of the hole's radius. */
  heart(
    o: Look,
    at: { mid: readonly [number, number]; off: Vec; back: Mat },
    went: number,
    fade: number,
    starry: number,
    is_: {
      readonly id: 'black-hole' | 'sagittarius-a';
      readonly heavy: number;
      readonly gas: number;
      /** The star beside it: which way it is from the hole, as the eye has it, and the cosine of half its width there. */
      readonly mate?: readonly [way: Vec, edge: number];
    } = { id: 'sagittarius-a', heavy: HEAVY, gas: 1 },
  ): boolean {
    const M = is_.heavy * 1476.625;
    const away = long(at.off);
    const px = (o.focal * M) / away;
    const r = Math.min(34 * px * 1.06, 6000);
    if (px * 6 < 0.5 || fade < 0.01) return false;
    const f = places[is_.id].frame;
    const t: Mat = [f[0], f[3], f[6], f[1], f[4], f[7], f[2], f[5], f[8]];
    const from = turned(t, times(at.off, 1 / M));
    const inv: Mat = [
      ...[0, 1, 2].map((i) => t[0] * at.back[i]! + t[1] * at.back[3 + i]! + t[2] * at.back[6 + i]!),
      ...[0, 1, 2].map((i) => t[3] * at.back[i]! + t[4] * at.back[3 + i]! + t[5] * at.back[6 + i]!),
      ...[0, 1, 2].map((i) => t[6] * at.back[i]! + t[7] * at.back[3 + i]! + t[8] * at.back[6 + i]!),
    ] as unknown as Mat;
    this.#chip.square(this.#heart, {
      mid: [at.mid[0], at.mid[1], away < 34 * M ? 9000 : r],
      from,
      back: inv,
      went,
      starry: starry,
      gas: is_.gas,
      mate: is_.mate ? [...turned(inv, is_.mate[0]), is_.mate[1]] : [0, 1, 0, 2],
      fade: fade * smooth(1, 4, px * 6),
    });
    return true;
  }
}
export const sunFar = AWAY;
