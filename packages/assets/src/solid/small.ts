import { clamp, seeded, TAU } from '@hkp/engine';
import {
  aboutY,
  aboutZ,
  add,
  after,
  ball,
  bead,
  GRAIN,
  lerp,
  long,
  Maker,
  type Piece,
  type Solid,
  STILL,
  spread,
  times,
  unit,
  type Vec,
} from '@hkp/solid';
import { since, type Thing } from './thing.ts';

const random = seeded(7);
/** Places where an electron may be found: round in the first shell, in six lobes in the second. */
const CLOUD = Array.from({ length: 900 }, () => {
  const a = Math.acos(2 * random() - 1);
  const b = random() * TAU;
  const n: Vec = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
  const r = -Math.log(1 - 0.97 * random()) * 0.13;
  const axis = Math.floor(random() * 6);
  const lobe: Vec = [0, 1, 2].map((i) => (i === axis % 3 ? (axis < 3 ? 1 : -1) : 0)) as unknown as Vec;
  const w = 0.17 * Math.sqrt(-2 * Math.log(1 - 0.95 * random()));
  return {
    round: times(n, 0.06 + r),
    lobed: add(times(lobe, 0.3 + 0.07 * (random() - 0.5)), n, w * 0.62),
    blink: random(),
    pace: 0.5 + random(),
  };
});
const NUCLEUS = spread(12);

export const atom: Thing = {
  id: 'atom',
  name: 'Atom',
  phase: 0,
  scale: -10,
  complexity: 0.1,
  from: 13.7996e9,
  rise: 3e5,
  out: [],
  pull: 0.3,
  turn: 0.9,
  rest: 0.95,
  touch: 'It takes in light, and its cloud swells.',
  pieces({ ago, sec, sway, since: t, presence }) {
    const heavy = since(ago, 13.5e9, 12.6e9);
    const swell = 1 + 0.9 * Math.exp(-t * 0.8) * (1 - Math.exp(-t * 9)) + 0.15 * sway;
    const out: Piece[] = [];
    const n = 1 + Math.round(heavy * 11);
    NUCLEUS.slice(0, n).forEach((p, i) => {
      const shake = 0.006 * Math.sin(sec * 9 + i * 2);
      const at = n === 1 ? ([0, 0, 0] as const) : times(p, 0.062 + shake);
      out.push({ shape: bead, at, size: 0.045, wash: i % 2 ? 'matter' : 'warm', outline: 0.8 });
    });
    const g = new Float32Array(CLOUD.length * GRAIN);
    CLOUD.forEach((c, i) => {
      const beat = (sec * c.pace * 0.35 + c.blink) % 1;
      const p = times(lerp(c.round, i % 3 ? c.lobed : c.round, heavy), swell);
      const d = unit([-p[2], 0.3 * p[1], p[0]]);
      g.set([...p, ...d, 0.004, Math.sin(beat * Math.PI) * 0.85 * presence], i * GRAIN);
    });
    out.push({ grains: g, count: CLOUD.length, wash: 'ink', width: 1.7 });
    return out;
  },
};

const rod = new Maker()
  .tube(
    [
      { at: [0, 0, 0], tall: 1, wide: 1 },
      { at: [0, 1, 0], tall: 1, wide: 1 },
    ],
    [0, 0, 1],
    8,
  )
  .shape('rod');
/** A rod from one place to another. */
export function between(a: Vec, b: Vec, thick: number, wash: Solid['wash']): Solid {
  const d = add(b, a, -1);
  const l = long(d) || 1e-6;
  const u = times(d, 1 / l);
  const s = unit(Math.abs(u[1]) < 0.95 ? [u[2], 0, -u[0]] : [1, 0, 0]);
  const w: Vec = [s[1] * u[2] - s[2] * u[1], s[2] * u[0] - s[0] * u[2], s[0] * u[1] - s[1] * u[0]];
  return {
    shape: rod,
    at: a,
    size: [thick, l, thick],
    turn: [s[0], u[0], w[0], s[1], u[1], w[1], s[2], u[2], w[2]],
    wash,
    outline: 0.7,
  };
}

export const helix: Thing = {
  id: 'dna',
  name: 'DNA',
  phase: 1,
  scale: -8.2,
  complexity: 0.27,
  from: 4.33e9,
  rise: 1.2e8,
  out: ['atom', 'earth'],
  turn: -0.5,
  tall: 1.05,
  touch: 'It opens down the middle, as it does to be copied.',
  pieces({ sec, since: t, sway, presence }) {
    const out: Piece[] = [];
    const open = Math.exp(-t * 0.45) * (1 - Math.exp(-t * 4));
    const n = 15;
    let last: [Vec, Vec] | undefined;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1);
      if (u > presence) break;
      const a = u * TAU * 1.35 + sec * 0.35 + sway * (u - 0.5) * 3;
      const gap = 0.16 + 0.15 * open * clamp((u - 0.25) * 2.2);
      const y = u - 0.5;
      const lean = 0.03 * Math.sin(sec * 0.7 + u * 4);
      const p: Vec = [Math.cos(a) * gap + lean, y, Math.sin(a) * gap];
      const q: Vec = [-Math.cos(a) * gap + lean, y, -Math.sin(a) * gap];
      const cut = open * clamp((u - 0.25) * 2.2);
      const m = lerp(p, q, 0.5);
      out.push(
        between(p, lerp(m, p, cut * 0.7), 0.017, i % 2 ? 'life' : 'paper'),
        between(q, lerp(m, q, cut * 0.7), 0.017, i % 2 ? 'paper' : 'life'),
      );
      out.push(
        { shape: bead, at: p, size: 0.042, wash: 'life' },
        { shape: bead, at: q, size: 0.042, wash: 'matter' },
      );
      if (last) out.push(between(last[0], p, 0.02, 'life'), between(last[1], q, 0.02, 'matter'));
      last = [p, q];
    }
    return out;
  },
};

const INSIDE = spread(9);
let turnOver = 0;
export const cell: Thing = {
  id: 'cell',
  name: 'Cell',
  phase: 1,
  scale: -5,
  complexity: 0.36,
  from: 3.9e9,
  rise: 1.5e8,
  out: ['dna', 'earth'],
  turn: -0.3,
  tall: 1.05,
  touch: 'It divides.',
  pieces({ ago, sec, since: t, sway, presence }) {
    const rich = since(ago, 1.75e9, 1.5e9);
    const beat = (sec / 19) % 1;
    const own = clamp((beat - 0.62) / 0.3) * clamp((1 - beat) / 0.04);
    const asked = clamp(t / 2.6) * clamp((5.5 - t) / 1.2);
    const d = Math.max(own, asked);
    const half = d * d * (3 - 2 * d);
    const r = 0.44 * (1 - 0.18 * half) * (0.3 + 0.7 * presence);
    const apart = half * r * 0.98;
    const maker = new Maker();
    // two balls that let go of one another, with a skin that never keeps still
    maker.skin(
      (i, j) => {
        const a = (i / 30) * Math.PI;
        const b = (j / 34) * TAU;
        const n: Vec = [-Math.cos(a), Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b)];
        const live =
          1 +
          (0.022 + 0.08 * Math.abs(sway)) * Math.sin(3 * a + sec * 1.3) * Math.cos(2 * b + sec * 0.8) +
          0.05 * sway * Math.cos(2 * a);
        const x = n[0] * r + Math.sign(n[0]) * apart * clamp(Math.abs(n[0]) * 2.4);
        const waist = 1 - 0.93 * half * Math.exp(-((x / (r * 0.42)) ** 2));
        return [x * live, n[1] * r * waist * live, n[2] * r * waist * live];
      },
      30,
      34,
      (i, j) => [(i / 30) * 1.4, (j / 34) * 2],
    );
    const out: Piece[] = [];
    for (const side of half > 0.02 ? [-1, 1] : [0]) {
      const o: Vec = [side * apart, 0, 0];
      const k = side ? 0.8 : 1;
      const drift: Vec = [0.02 * Math.sin(sec * 0.5), 0.02 * Math.cos(sec * 0.4), -0.02];
      if (rich > 0.02) {
        out.push({
          shape: ball,
          at: add(o, drift),
          size: 0.155 * rich * k,
          wash: 'mind',
          line: 'mind',
          turn: aboutZ(0.4),
        });
        out.push({
          shape: bead,
          at: add(o, add(drift, [0.05, 0.05, 0.12 * k])),
          size: 0.05 * rich * k,
          wash: 'ink',
        });
      }
      INSIDE.forEach((p, i) => {
        const a = sec * 0.12 + i;
        const at = add(o, [
          Math.cos(a) * p[0] * r * 0.68 - Math.sin(a) * p[2] * r * 0.3,
          p[1] * r * 0.68,
          p[2] * r * 0.4 - 0.02,
        ]);
        const show = i % 3 === 0 ? 1 : rich;
        if (show > 0.02)
          out.push({
            shape: bead,
            at,
            size: [0.062 * show * k, 0.03 * show * k, 0.03 * show * k],
            turn: after(aboutZ(a * 2.1), aboutY(i)),
            wash: i % 3 ? 'ochre' : 'life',
            outline: 0.8,
          });
      });
      if (rich < 0.98) {
        // before there was a kernel, one tangled thread
        const tangle = Array.from({ length: 34 }, (_, i): { at: Vec; tall: number; wide: number } => {
          const a = i * 0.62;
          return {
            at: [
              0.13 * Math.cos(a * 1.3 + 0.2 * Math.sin(sec * 0.6)),
              0.1 * Math.sin(a * 1.7),
              0.09 * Math.sin(a),
            ],
            tall: 0.011,
            wide: 0.011,
          };
        });
        out.push({
          shape: new Maker().tube(tangle, [0, 0, 1], 6).shape(`tangle${side}`, turnOver),
          at: o,
          size: (1 - rich) * k,
          wash: 'mind',
          line: 'mind',
          outline: 0.7,
        });
      }
    }
    out.push({
      shape: maker.shape('cell', ++turnOver),
      wash: 'life',
      skin: 'glass',
      how: [0.42, 0, 0.035, 0],
      turn: STILL,
      outline: 1.2,
    });
    return out;
  },
};
