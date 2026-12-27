import { add, bead, GRAIN, type Piece, times, type Vec } from '@hkp/solid';
import type { Level } from '../level.ts';
import { type Copy, many } from './build.ts';
import { anywhere, grows, roll } from './chance.ts';
import { across } from './nucleus.ts';

const COLOURS = ['hot', 'life', 'sea'] as const;
/** So many gluons and pairs there are while the view gets half as wide, and each is drawn with so many strokes. */
const [EACH, STROKES] = [26, 20];
/** What is this much wider than the page has gone by the reader, and what is this much smaller is not seen yet. */
const [OUTER, INNER] = [1.1, 5.2];

/**
 * A quark has no size that anybody could measure: it is smaller than 0.43 of a billionth of a billionth of a metre (ZEUS
 * Collaboration, Physics Letters B 757, 468, 2016). What is seen round it goes on and on, and is never the same thing twice.
 */
export const quark: Level = {
  id: 'quark',
  name: 'A quark',
  say: 'It has shown no size, however closely it was looked at. The closer one looks, the more comes and goes around it.',
  sure: 'drawn',
  unit: 1e-18,
  from: 700,
  to: 0.03,
  named: 160,
  begin(seed) {
    const grains = new Float32Array(EACH * 7 * STROKES * GRAIN);
    let version = 0;
    return ({ tall, sec }) => {
      const page = Math.log2(tall);
      let count = 0;
      const pairs: Record<string, Copy[]> = { hot: [], life: [], sea: [] };
      const first = Math.ceil((-OUTER - page) * EACH);
      const last = Math.floor((INNER - page) * EACH);
      for (let k = first; k <= last; k++) {
        // so far out it is, as a power of two, and so large on the page
        const s = -k / EACH;
        const seen = grows(2 ** OUTER, 1.1, 2 ** (s - page)) * grows(2 ** -INNER, 0.06, 2 ** (s - page));
        if (seen < 0.03) continue;
        const life = 0.7 + 1.1 * roll(k, seed, 21);
        const age = sec / life + roll(k, seed, 22);
        const t = Math.floor(age);
        const there = Math.sin(Math.PI * (age - t));
        const r = 2 ** s * 0.62;
        const at = times(anywhere(roll(k, t, 23), roll(k, t, 24)), r);
        const way = anywhere(roll(k, t, 25), roll(k, t, 26));
        if (k % 3 === 0) {
          const c = COLOURS[Math.floor(roll(k, t, 27) * 3)]!;
          const apart = r * 0.13 * there;
          for (const side of [1, -1])
            pairs[c]!.push({ at: add(at, way, side * apart), size: r * 0.045 * there ** 0.6 * seen });
          continue;
        }
        // a gluon is drawn as a coil, as physicists draw it
        const [u, v] = across(way);
        const long = r * (0.34 + 0.3 * roll(k, t, 28));
        const wide = r * 0.042;
        const on = (q: number): Vec => {
          const w = q * 4 * 2 * Math.PI + sec * 4;
          return add(add(add(at, way, (q - 0.5) * long), u, Math.cos(w) * wide), v, Math.sin(w) * wide);
        };
        for (let i = 0; i < STROKES; i++) {
          const g = count * GRAIN;
          if (g >= grains.length) break;
          count++;
          const [p, q] = [on(i / STROKES), on((i + 1) / STROKES)];
          const d = add(q, p, -1);
          const l = Math.hypot(...d) || 1;
          grains.set([...times(add(p, q), 0.5), ...times(d, 1 / l), l * 0.55, there * seen * 0.95], g);
        }
      }
      version++;
      const now = COLOURS[Math.floor(sec / 1.7) % 3]!;
      return [
        // it is a point, and a point is as large as it has to be to be seen
        { shape: bead, size: 0.0085 * tall, wash: now, outline: 0.9 },
        { grains, count, wash: 'warm', width: 1.5 },
        ...COLOURS.map(
          (c): Piece => ({
            ...{ shape: bead, many: many(`depths/quark/${c}`, pairs[c]!, version), wash: c },
            ...{ fine: 0.02 * tall, outline: 0.7 },
          }),
        ),
      ];
    };
  },
};
