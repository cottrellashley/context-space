import { seeded, TAU } from '@hkp/engine';
import { add, cross, GRAIN, long, Maker, type Piece, times, unit, type Vec } from '@hkp/solid';
import type { Level } from '../level.ts';
import { bend, type Copy, frame, many, pip, tubeOf } from './build.ts';
import { FOCUS } from './dna.ts';
import { threadsOf } from './kernel.ts';

/** One unit is ten millionths of a millimetre. DNA is two millionths thick, and goes round a core 1.65 times. */
const THICK = 0.1;
const ROUND = 0.42;
const TURNS = 1.65;
const RISE = 0.27;
/** The thread goes along x here. */
const SHIFT = times(FOCUS, -0.01);
const HALF = 1;

const coil = (u: number): Vec => {
  const a = (u - 0.5) * TURNS * TAU - Math.PI / 2;
  return [Math.cos(a) * ROUND, Math.sin(a) * ROUND, (u - 0.5) * TURNS * RISE];
};
const wound = tubeOf(
  'depths/beads/wound',
  Array.from({ length: 57 }, (_, i) => coil(i / 56)),
  THICK,
  10,
);
/** Eight balls of protein, two of each kind. */
const CORE = [0, 1, 2, 3].map((k) =>
  [0, 1].map((s): Vec => {
    const a = (k / 4) * TAU + (s ? 0.75 : 0);
    return [Math.cos(a) * 0.17, Math.sin(a) * 0.17, s ? 0.105 : -0.105];
  }),
);
const KINDS = ['hot', 'warm', 'ochre', 'matter'] as const;

export const beads: Level = {
  id: 'beads',
  name: 'A thread on its reels',
  say: 'Every thread of DNA is wound round small reels of protein, so that metres of it fit in the kernel.',
  sure: 'measured',
  unit: 1e-8,
  from: 90,
  to: 0.02,
  named: 26,
  words: [
    { name: 'Reel of protein', at: [1.75, -0.35, 0], from: 13, to: 4.4 },
    { name: 'DNA', at: [-0.55, -0.2, 0], from: 7, to: 2.2 },
  ],
  begin(seed) {
    const random = seeded(seed + 31);
    const reels: { at: Vec; x: Vec; y: Vec; z: Vec }[] = [];
    const lines = new Maker();
    let parts = 0;
    // the reels follow the way that the thread is seen to take from further off
    const course = threadsOf(seed)[0]!;
    const on = (side: number, i: number): Vec => {
      const k = (side > 0 ? 0 : course.count / 2) + Math.min(i, course.count / 2 - 1);
      return times(
        [course.grains[k * GRAIN]!, course.grains[k * GRAIN + 1]!, course.grains[k * GRAIN + 2]!],
        100,
      );
    };
    const lay = (line: readonly Vec[]): void => {
      lines.tube(
        line.map((at) => ({ at, tall: THICK, wide: THICK })),
        [0.13, 0.21, 0.97],
        8,
      );
      parts++;
    };
    for (const side of [1, -1]) {
      let end = add(SHIFT, [side * HALF, 0, 0]);
      let way: Vec = [side, 0, 0];
      for (let i = 0; i < 150; i++) {
        // each reel stands where the thread comes to it, turned as it likes
        let best: { at: Vec; x: Vec; y: Vec; z: Vec } | undefined;
        for (let tries = 0; tries < 24 && !best; tries++) {
          const go = unit(add(way, [random() - 0.5, random() - 0.5, random() - 0.5], i ? 1.5 : 0.25));
          const to = add(on(side, Math.floor(i / 7) + 1), end, -1);
          const back = times(to, (i > 2 ? 0.9 : 0) / Math.max(4, long(to)));
          const x = unit(add(go, back));
          const z = unit(cross(x, unit([random() - 0.5, random() - 0.5, random() - 0.5])));
          const y = cross(z, x);
          const at = add(end, x, i ? 1.15 : 0.95);
          if (reels.every((r) => long(add(r.at, at, -1)) > 1.12)) best = { at, x, y, z };
          else if (tries === 23) best = { at: add(at, x, 0.6), x, y, z };
        }
        const its = best!;
        reels.push(its);
        const place = (v: Vec): Vec => add(its.at, add(add(times(its.x, v[0]), its.y, v[1]), its.z, v[2]));
        const tangent = (u: number, s: number): Vec =>
          times(unit(add(place(coil(u + s * 0.01)), place(coil(u)), -1)), 0.9);
        lay(bend(end, times(way, 0.9), place(coil(0)), tangent(0, 1), 10));
        end = place(coil(1));
        way = unit(times(tangent(1, -1), -1));
      }
    }
    const turned: Copy[] = reels.map((r) => ({ at: r.at, size: 1, spin: frame(r.x, r.y, r.z) }));
    const wraps = many('depths/beads/reels', turned);
    const cores = CORE.map((two, k) =>
      many(
        `depths/beads/core${k}`,
        reels.flatMap((r) =>
          two.map(
            (v): Copy => ({ at: add(r.at, add(add(times(r.x, v[0]), r.y, v[1]), r.z, v[2])), size: 0.2 }),
          ),
        ),
      ),
    );
    const between = lines.shape(`depths/beads/between/${seed}/${parts}`);
    const bridge = tubeOf(
      'depths/beads/bridge',
      bend([-HALF, 0, 0], [2, 0, 0], [HALF, 0, 0], [2, 0, 0], 8),
      1,
    );
    return ({ tall }) => {
      const thin = tall > 14 ? THICK : 0.02;
      return [
        ...cores.map((c, k): Piece => ({ shape: pip, many: c, wash: KINDS[k]!, fine: 0.2, outline: 0.8 })),
        { shape: wound, many: wraps, wash: 'mind', line: 'mind', fine: 0.3 },
        { shape: between, wash: 'mind', line: 'mind', fine: 0.02 },
        // where the reader goes, the thread itself takes the place of its picture
        ...(tall > 9
          ? [
              {
                shape: bridge,
                at: SHIFT,
                size: [1, thin, thin],
                wash: 'mind',
                line: 'mind',
                fine: 0.1,
              } as Piece,
            ]
          : []),
      ];
    };
  },
};
