/**
 * Writes packages/depths/src/data/glass.json: the atoms of a glass and of molten rock, which have no order that repeats. They
 * are let go when very hot, and cooled until they hold. How they push and pull is from Pedone, Malavasi, Menziani, Cormack
 * and Segre, Journal of Physical Chemistry B 110, 11780 (2006).
 *
 *     node tools/crystals/glass.ts packages/depths/src/data/glass.json
 */
import { writeFileSync } from 'node:fs';
import { roll } from '../../packages/depths/src/levels/chance.ts';

/** The charge and the mass of each, and how it holds an oxygen: how strongly, how steeply, how far off, and what keeps them apart. */
const ATOMS = {
  Si: [2.4, 28.086, 0.340554, 2.0067, 2.1, 1],
  Al: [1.8, 26.982, 0.361581, 1.900442, 2.164818, 0.9],
  Mg: [1.2, 24.305, 0.038908, 2.281, 2.586153, 5],
  Ca: [1.2, 40.078, 0.030211, 2.241334, 2.923245, 5],
  Na: [0.6, 22.99, 0.023363, 1.763867, 3.006315, 5],
  K: [0.6, 39.098, 0.011612, 2.062605, 3.305308, 5],
  O: [-1.2, 15.999, 0.042395, 1.379316, 3.618701, 22],
} as const;
type Kind = keyof typeof ATOMS;
const [REACH, FINE, STEP] = [7, 400, 0.15];
const BOLTZMANN = 8.617333e-5;

function table(a: Kind, b: Kind): Float64Array {
  const charge = 14.399645 * ATOMS[a][0] * ATOMS[b][0];
  const [p, q] = [a === 'O' ? b : a, a === 'O' || b === 'O'];
  const [, , D, k, far, C] = ATOMS[p];
  const pull = (r: number): number => 1 / (r * r);
  const out = new Float64Array(REACH * REACH * FINE + 2);
  for (let i = 0; i < out.length; i++) {
    const r = Math.max(0.9, Math.sqrt(i / FINE));
    if (r >= REACH) continue;
    let f = charge * (pull(r) * Math.exp(-((r / 6) ** 4)) - pull(REACH) * Math.exp(-((REACH / 6) ** 4)));
    if (q && r < 5.5) {
      const e = Math.exp(-k * (r - far));
      f += -2 * D * k * e * (1 - e) + (12 * C) / r ** 13;
    }
    out[i] = f / r;
  }
  return out;
}

function cooled(name: string, many: Partial<Record<Kind, number>>, heavy: number, end: number): object {
  const kinds = (Object.keys(many) as Kind[]).flatMap((k) => Array<Kind>(many[k]!).fill(k));
  const n = kinds.length;
  const mass: number[] = kinds.map((k) => ATOMS[k][1]);
  const side = Math.cbrt((mass.reduce((a, b) => a + b) * 1.660539) / heavy);
  const sorts = [...new Set(kinds)];
  const tables = sorts.map((a) => sorts.map((b) => table(a, b)));
  const sort = kinds.map((k) => sorts.indexOf(k));
  const [x, v, f] = [new Float64Array(n * 3), new Float64Array(n * 3), new Float64Array(n * 3)];
  // they begin in rows, each kind strewn among the rest
  const row = Math.ceil(Math.cbrt(n));
  const order = kinds.map((_, i) => i).sort((a, b) => roll(a, 7) - roll(b, 7));
  order.forEach((i, k) => {
    const at = [k % row, Math.floor(k / row) % row, Math.floor(k / row / row)];
    for (let d = 0; d < 3; d++) x[i * 3 + d] = ((at[d]! + 0.5) / row) * side + (roll(i, d, 3) - 0.5) * 0.3;
  });
  const push = (): void => {
    f.fill(0);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < i; j++) {
        let dx = x[i * 3]! - x[j * 3]!;
        let dy = x[i * 3 + 1]! - x[j * 3 + 1]!;
        let dz = x[i * 3 + 2]! - x[j * 3 + 2]!;
        dx -= side * Math.round(dx / side);
        dy -= side * Math.round(dy / side);
        dz -= side * Math.round(dz / side);
        const r = (dx * dx + dy * dy + dz * dz) * FINE;
        if (r >= REACH * REACH * FINE) continue;
        const g = Math.max(-60, Math.min(60, tables[sort[i]!]![sort[j]!]![r | 0]!));
        f[i * 3] = f[i * 3]! + g * dx;
        f[i * 3 + 1] = f[i * 3 + 1]! + g * dy;
        f[i * 3 + 2] = f[i * 3 + 2]! + g * dz;
        f[j * 3] = f[j * 3]! - g * dx;
        f[j * 3 + 1] = f[j * 3 + 1]! - g * dy;
        f[j * 3 + 2] = f[j * 3 + 2]! - g * dz;
      }
  };
  const steps = 22000;
  push();
  for (let s = 0; s < steps; s++) {
    const u = Math.max(0, (s / steps - 0.2) / 0.75);
    const warm = u < 1 ? 5000 * (end / 5000) ** u : end;
    let e = 0;
    for (let k = 0; k < n * 3; k++) {
      v[k] = v[k]! + (0.5 * STEP * f[k]!) / mass[(k / 3) | 0]!;
      x[k] = x[k]! + STEP * v[k]!;
    }
    push();
    for (let k = 0; k < n * 3; k++) {
      v[k] = v[k]! + (0.5 * STEP * f[k]!) / mass[(k / 3) | 0]!;
      e += mass[(k / 3) | 0]! * v[k]! ** 2;
    }
    const is = e / (n * 3) / BOLTZMANN;
    const k = Math.sqrt(Math.max(0.5, Math.min(1.2, 1 + 0.1 * (warm / Math.max(1, is) - 1))));
    for (let i = 0; i < n * 3; i++) v[i] = v[i]! * k;
  }
  const far = (i: number, j: number): number =>
    Math.hypot(
      ...[0, 1, 2].map((d) => {
        const w = x[i * 3 + d]! - x[j * 3 + d]!;
        return w - side * Math.round(w / side);
      }),
    );
  const tell = sorts
    .filter((k) => k !== 'O')
    .map((k) => {
      const near = kinds
        .flatMap((c, i) => (c === k ? [i] : []))
        .map((i) => {
          const all = kinds.flatMap((c, j) => (c === 'O' ? [far(i, j)] : [])).sort((a, b) => a - b);
          return { first: all[0]!, held: all.filter((r) => r < (k === 'Si' || k === 'Al' ? 2.3 : 3)).length };
        });
      const mean = (g: (q: { first: number; held: number }) => number): string =>
        (near.reduce((a, q) => a + g(q), 0) / near.length).toFixed(2);
      return `${k}: nearest oxygen ${mean((q) => q.first)}, holds ${mean((q) => q.held)}`;
    });
  console.log(name, n, 'atoms in', side.toFixed(2), tell.join('; '));
  return {
    side: Number(side.toFixed(3)),
    atoms: kinds.map((k, i) => [
      k,
      ...[0, 1, 2].map((d) => {
        const w = x[i * 3 + d]! / side;
        return Number(((w - Math.floor(w)) * side).toFixed(2));
      }),
    ]),
  };
}

const written = {
  glass: cooled('glass', { Si: 56, Al: 12, K: 12, O: 136 }, 2.4, 300),
  melt: cooled('melt', { Si: 44, Al: 14, Ca: 12, Mg: 12, Na: 6, O: 136 }, 2.7, 1500),
};
writeFileSync(process.argv[2]!, `${JSON.stringify(written).replace('},"melt"', '},\n"melt"')}\n`);
