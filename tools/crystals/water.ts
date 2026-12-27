/**
 * Writes packages/depths/src/data/water.json: fresh and salt water as a reader finds it, after it has been left to itself
 * for a while. The molecules are first set out in rows, and then `Pool` lets them go.
 *
 *     node tools/crystals/water.ts packages/depths/src/data/water.json [picoseconds]
 */
import { writeFileSync } from 'node:fs';
import { Pool, type Start } from '../../packages/depths/src/forms/pool.ts';
import { roll } from '../../packages/depths/src/levels/chance.ts';

const BOX = [24.8, 24.8, 15.5] as const;
const ROWS = [8, 8, 5] as const;
/** So many fit into the box when it is as dense as water is. */
const MANY = 317;
const [out, time] = [process.argv[2]!, Number(process.argv[3] ?? 60)];

/** `salt` of each ion. Each takes about the room of a molecule. */
function begun(salt: number): Start {
  const places: [number, number, number][] = [];
  for (let i = 0; i < ROWS[0]; i++)
    for (let j = 0; j < ROWS[1]; j++)
      for (let k = 0; k < ROWS[2]; k++)
        places.push([
          ((i + 0.5) / ROWS[0]) * BOX[0],
          ((j + 0.5) / ROWS[1]) * BOX[1],
          ((k + 0.5) / ROWS[2]) * BOX[2],
        ]);
  // the ions are taken from places far from one another
  const step = Math.floor(places.length / Math.max(1, salt * 2));
  const ions = Array.from({ length: salt * 2 }, (_, n) => (n * step + 17 * (n % 3)) % places.length);
  const free = places.filter((_, i) => !ions.includes(i)).slice(0, MANY - salt * 2);
  const tell = (n: readonly number[]): number[] => n.map((x) => Math.round(x * 100));
  const at = (parity: number): number[] => ions.flatMap((i, n) => (n % 2 === parity ? tell(places[i]!) : []));
  return {
    box: BOX,
    water: free.flatMap((p, i) => [
      ...tell(p),
      ...[1, 2, 3, 4].map((k) => Math.round((roll(i, k, 9) - 0.5) * 200)),
    ]),
    sodium: at(0),
    chlorine: at(1),
  };
}
/** How often one oxygen is so far from another, against a gas. The first number is for 0 to 0.2 ångströms. */
function apart(pool: Pool, sum: number[]): void {
  const [A, B, C] = pool.box;
  const p = pool.points;
  for (let i = 0; i < pool.waters; i++)
    for (let j = 0; j < i; j++) {
      const d = [0, 1, 2].map((k) => p[i * 9 + k]! - p[j * 9 + k]!) as [number, number, number];
      const r = Math.hypot(
        d[0] - A * Math.round(d[0] / A),
        d[1] - B * Math.round(d[1] / B),
        d[2] - C * Math.round(d[2] / C),
      );
      const k = Math.floor(r / 0.2);
      sum[k] = (sum[k] ?? 0) + 2;
    }
}

const written: Record<string, Start> = {};
for (const [name, salt] of [
  ['fresh', 0],
  ['sea', 3],
] as const) {
  const pool = new Pool(begun(salt), 1);
  const began = performance.now();
  const steps = Math.round(time / 0.004);
  const sum: number[] = [];
  let [heat, looks] = [0, 0];
  for (let i = 0; i < steps; i++) {
    pool.step();
    if (i > steps / 2 && i % 50 === 0) {
      apart(pool, sum);
      heat += pool.warmth();
      looks++;
    }
  }
  const thick = pool.waters / (BOX[0] * BOX[1] * BOX[2]);
  const g = Array.from({ length: 35 }, (_, k) => {
    const shell = (4 / 3) * Math.PI * ((k + 1) ** 3 - k ** 3) * 0.008;
    return (sum[k] ?? 0) / looks / pool.waters / shell / thick;
  });
  let near = 0;
  for (let k = 0; k < 17; k++) near += (sum[k] ?? 0) / looks / pool.waters;
  console.log(
    name,
    `${((performance.now() - began) / steps).toFixed(3)} ms a step, ${(heat / looks).toFixed(0)} K,`,
    `${near.toFixed(1)} neighbours within 3.4,`,
    g
      .slice(11)
      .map((x) => x.toFixed(2))
      .join(' '),
  );
  const round = (x: number): number => Math.round(x * 100);
  const inside = (x: number, k: number): number => round(x - BOX[k]! * Math.floor(x / BOX[k]!));
  const water: number[] = [];
  for (let i = 0; i < pool.waters; i++)
    water.push(
      ...[0, 1, 2].map((k) => inside(pool.at[i * 3 + k]!, k)),
      ...[0, 1, 2, 3].map((k) => round(pool.spin[i * 4 + k]!)),
    );
  const ions = (kind: 'Na' | 'Cl'): number[] =>
    Array.from({ length: pool.bodies - pool.waters }, (_, n) => n)
      .filter((n) => pool.ion(n) === kind)
      .flatMap((n) => [0, 1, 2].map((k) => inside(pool.at[(pool.waters + n) * 3 + k]!, k)));
  written[name] = { box: BOX, water, sodium: ions('Na'), chlorine: ions('Cl') };
}
writeFileSync(out, `${JSON.stringify(written).replace('},"sea"', '},\n"sea"')}\n`);
